import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type DesignDocument,
  designDocumentSchema,
  DESIGN_SCHEMA_VERSION,
  parseDesign,
  SAMPLE_DESIGN,
  visibleSections,
  type Widget,
} from '@wedding/design-schema';
import { applyTemplateTo, findTemplate, findVariant } from '@wedding/templates';
import {
  type ApplyTemplateInput,
  type ApiErrorResponse,
  type CreateDesignVersionInput,
  type DesignConflictResponse,
  type DesignDto,
  type DesignVersionDto,
  MAX_DESIGN_BYTES,
  type SaveDesignResponse,
} from '@wedding/types';
import type { DesignDocumentRecord } from '../database/schema';
import { PlansService } from '../plans/plans.service';
import { TemplateSettingsRepository } from '../templates/template-settings.repository';
import { TEMPLATE_UNAVAILABLE } from '../templates/templates.service';
import { WeddingsService } from '../weddings/weddings.service';
import { toDesignDto, toVersionDto } from './design.mapper';
import { DesignsRepository } from './designs.repository';

/** At most one automatic snapshot per this interval while someone is editing. */
export const AUTO_VERSION_INTERVAL_MS = 10 * 60_000;
export const MAX_AUTO_VERSIONS = 50;
export const MAX_MANUAL_VERSIONS = 100;
/** Validation errors listed per response; a broken document can have thousands. */
const MAX_REPORTED_ISSUES = 20;

function sizeOf(document: DesignDocument): number {
  return Buffer.byteLength(JSON.stringify(document), 'utf8');
}

@Injectable()
export class DesignsService {
  constructor(
    private readonly repo: DesignsRepository,
    private readonly weddings: WeddingsService,
    private readonly plans: PlansService,
    private readonly templateSettings: TemplateSettingsRepository,
  ) {}

  /** The wedding's design; created from the starter design on first open. */
  async get(weddingId: string, ownerId: string): Promise<DesignDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    return toDesignDto(await this.ensure(weddingId));
  }

  async save(
    weddingId: string,
    ownerId: string,
    input: { revision: number; document: unknown },
  ): Promise<SaveDesignResponse> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const document = this.validate(input.document);
    const sizeBytes = sizeOf(document);
    if (sizeBytes > MAX_DESIGN_BYTES) {
      throw new PayloadTooLargeException(
        `Desain terlalu besar (${Math.ceil(sizeBytes / 1024)} KB, maksimal ${MAX_DESIGN_BYTES / 1000} KB)`,
      );
    }

    await this.plans.assertPublishedDesignFits(weddingId, document);
    const current = await this.ensure(weddingId);
    const saved = await this.repo.saveIfRevision(
      current.id,
      input.revision,
      document,
      DESIGN_SCHEMA_VERSION,
    );
    if (!saved) {
      throw await this.conflict(weddingId);
    }

    const autoVersionCreated = await this.maybeAutoVersion(current.id, saved.revision, document, sizeBytes);
    return { revision: saved.revision, updatedAt: saved.updatedAt.toISOString(), autoVersionCreated };
  }

  async listVersions(weddingId: string, ownerId: string): Promise<DesignVersionDto[]> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const design = await this.ensure(weddingId);
    return (await this.repo.listVersions(design.id)).map(toVersionDto);
  }

  /** "Simpan versi": a named snapshot of what is saved right now. */
  async createVersion(
    weddingId: string,
    ownerId: string,
    input: CreateDesignVersionInput,
  ): Promise<DesignVersionDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const design = await this.ensure(weddingId);
    if ((await this.repo.countVersions(design.id, 'manual')) >= MAX_MANUAL_VERSIONS) {
      throw new UnprocessableEntityException(
        `Maksimal ${MAX_MANUAL_VERSIONS} versi tersimpan. Hapus versi lama dulu.`,
      );
    }
    const version = await this.repo.createVersion({
      documentId: design.id,
      revision: design.revision,
      kind: 'manual',
      label: input.label,
      document: design.document,
      sizeBytes: sizeOf(design.document),
    });
    return toVersionDto(version);
  }

  async getVersion(
    weddingId: string,
    ownerId: string,
    versionId: string,
  ): Promise<{ version: DesignVersionDto; document: DesignDocument }> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const design = await this.ensure(weddingId);
    const version = await this.repo.findVersion(design.id, versionId);
    if (!version) {
      throw new NotFoundException('Versi tidak ditemukan');
    }
    const { document, ...summary } = version;
    return { version: toVersionDto(summary), document };
  }

  /**
   * Makes a version the current design. The design as it was is snapshotted first, so a restore
   * can itself be undone from the version list.
   */
  async restore(weddingId: string, ownerId: string, versionId: string): Promise<DesignDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const design = await this.ensure(weddingId);
    const version = await this.repo.findVersion(design.id, versionId);
    if (!version) {
      throw new NotFoundException('Versi tidak ditemukan');
    }
    const parsed = parseDesign(version.document);
    if (!parsed.success) {
      throw new UnprocessableEntityException('Versi ini tidak cocok dengan format desain saat ini');
    }
    await this.plans.assertPublishedDesignFits(weddingId, parsed.data);

    await this.repo.createVersion({
      documentId: design.id,
      revision: design.revision,
      kind: 'auto',
      label: `Sebelum memulihkan versi revisi ${version.revision}`,
      document: design.document,
      sizeBytes: sizeOf(design.document),
    });
    const saved = await this.repo.saveIfRevision(design.id, design.revision, parsed.data, DESIGN_SCHEMA_VERSION);
    if (!saved) {
      throw await this.conflict(weddingId);
    }
    await this.repo.pruneAutoVersions(design.id, MAX_AUTO_VERSIONS);
    return toDesignDto((await this.repo.findByWedding(weddingId))!);
  }

  /**
   * Replaces the design with a template. The design as it was is snapshotted first, so the switch
   * can be undone from the version list.
   */
  async applyTemplate(weddingId: string, ownerId: string, input: ApplyTemplateInput): Promise<DesignDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const template = findTemplate(input.templateId);
    const variant = template && findVariant(template, input.variantId);
    if (!template || !variant) {
      throw new NotFoundException('Template tidak ditemukan');
    }
    if (!(await this.templateSettings.isActive(template.id))) {
      throw new NotFoundException(TEMPLATE_UNAVAILABLE);
    }
    const design = await this.ensure(weddingId);
    const { document, themeOnly } = applyTemplateTo(design.document, template, variant.id, {
      keepContent: input.keepContent,
    });
    await this.plans.assertPublishedDesignFits(weddingId, document);
    await this.repo.createVersion({
      documentId: design.id,
      revision: design.revision,
      kind: 'auto',
      label: themeOnly
        ? `Sebelum ganti warna ke ${variant.name}`
        : `Sebelum memakai template ${template.name} (${variant.name})`,
      document: design.document,
      sizeBytes: sizeOf(design.document),
    });
    const saved = await this.repo.saveIfRevision(design.id, design.revision, document, DESIGN_SCHEMA_VERSION);
    if (!saved) {
      throw await this.conflict(weddingId);
    }
    await this.repo.pruneAutoVersions(design.id, MAX_AUTO_VERSIONS);
    return toDesignDto((await this.repo.findByWedding(weddingId))!);
  }

  /** The first widget of a kind that guests can see (not in a hidden section, not hidden). */
  async findVisibleWidget<K extends Widget['kind']>(
    weddingId: string,
    kind: K,
  ): Promise<Extract<Widget, { kind: K }> | undefined> {
    const doc = await this.findDocument(weddingId);
    if (!doc) return undefined;
    for (const section of visibleSections(doc)) {
      for (const el of section.elements) {
        if (el.type === 'widget' && el.widget.kind === kind) return el.widget as Extract<Widget, { kind: K }>;
      }
    }
    return undefined;
  }

  /** The saved design for the public invitation; null when the couple never opened the editor. */
  async findDocument(weddingId: string): Promise<DesignDocument | null> {
    return (await this.repo.findByWedding(weddingId))?.document ?? null;
  }

  private async ensure(weddingId: string): Promise<DesignDocumentRecord> {
    return (
      (await this.repo.findByWedding(weddingId)) ??
      (await this.repo.createIfMissing(
        weddingId,
        designDocumentSchema.parse(SAMPLE_DESIGN),
        DESIGN_SCHEMA_VERSION,
      ))
    );
  }

  private validate(input: unknown): DesignDocument {
    const parsed = parseDesign(input);
    if (parsed.success) {
      return parsed.data;
    }
    const body: ApiErrorResponse = {
      statusCode: 400,
      message: 'Desain tidak valid',
      error: 'Bad Request',
      errors: parsed.issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => ({
        path: issue.path ? `document.${issue.path}` : 'document',
        message: issue.message,
      })),
    };
    throw new BadRequestException(body);
  }

  private async conflict(weddingId: string): Promise<ConflictException> {
    const latest = await this.repo.findByWedding(weddingId);
    const body: DesignConflictResponse = {
      statusCode: 409,
      message: 'Desain sudah diubah di tab atau perangkat lain. Muat ulang untuk melihat versi terbaru.',
      error: 'Conflict',
      currentRevision: latest?.revision ?? 0,
    };
    return new ConflictException(body);
  }

  private async maybeAutoVersion(
    documentId: string,
    revision: number,
    document: DesignDocument,
    sizeBytes: number,
  ): Promise<boolean> {
    const last = await this.repo.latestVersionAt(documentId);
    if (last && Date.now() - last.getTime() < AUTO_VERSION_INTERVAL_MS) {
      return false;
    }
    await this.repo.createVersion({ documentId, revision, kind: 'auto', label: null, document, sizeBytes });
    await this.repo.pruneAutoVersions(documentId, MAX_AUTO_VERSIONS);
    return true;
  }
}
