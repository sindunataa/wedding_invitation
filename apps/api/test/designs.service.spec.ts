import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { type DesignDocument, designDocumentSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import type { DesignVersionKind } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DesignDocumentRecord, DesignVersionRecord } from '../src/database/schema';
import {
  AUTO_VERSION_INTERVAL_MS,
  DesignsService,
  MAX_AUTO_VERSIONS,
} from '../src/designs/designs.service';

const OWNER = randomUUID();
const STRANGER = randomUUID();
const WEDDING = randomUUID();

/** In-memory stand-in with the same surface as DesignsRepository. */
class FakeDesignsRepository {
  docs: DesignDocumentRecord[] = [];
  versions: DesignVersionRecord[] = [];

  async findByWedding(weddingId: string) {
    return this.docs.find((d) => d.weddingId === weddingId);
  }
  async createIfMissing(weddingId: string, document: DesignDocument, schemaVersion: number) {
    const existing = await this.findByWedding(weddingId);
    if (existing) return existing;
    const now = new Date();
    const row: DesignDocumentRecord = {
      id: randomUUID(),
      weddingId,
      document: structuredClone(document),
      schemaVersion,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.docs.push(row);
    return row;
  }
  async saveIfRevision(id: string, expected: number, document: DesignDocument, schemaVersion: number) {
    const row = this.docs.find((d) => d.id === id);
    if (!row || row.revision !== expected) return undefined;
    Object.assign(row, { document: structuredClone(document), schemaVersion, revision: row.revision + 1, updatedAt: new Date() });
    return { revision: row.revision, updatedAt: row.updatedAt };
  }
  async latestVersionAt(documentId: string) {
    return this.versions
      .filter((v) => v.documentId === documentId)
      .map((v) => v.createdAt)
      .sort((a, b) => b.getTime() - a.getTime())[0];
  }
  async createVersion(data: {
    documentId: string;
    revision: number;
    kind: DesignVersionKind;
    label: string | null;
    document: DesignDocument;
    sizeBytes: number;
  }) {
    const row: DesignVersionRecord = { id: randomUUID(), createdAt: new Date(), ...data, document: structuredClone(data.document) };
    this.versions.push(row);
    const { document: _d, ...summary } = row;
    return summary;
  }
  async listVersions(documentId: string) {
    return this.versions
      .filter((v) => v.documentId === documentId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(({ document: _d, ...summary }) => summary);
  }
  async findVersion(documentId: string, id: string) {
    return this.versions.find((v) => v.documentId === documentId && v.id === id);
  }
  async countVersions(documentId: string, kind: DesignVersionKind) {
    return this.versions.filter((v) => v.documentId === documentId && v.kind === kind).length;
  }
  async pruneAutoVersions(documentId: string, keep: number) {
    const autos = this.versions
      .filter((v) => v.documentId === documentId && v.kind === 'auto')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const drop = new Set(autos.slice(keep).map((v) => v.id));
    this.versions = this.versions.filter((v) => !drop.has(v.id));
  }
}

function setup() {
  const repo = new FakeDesignsRepository();
  const weddings = {
    assertOwned: vi.fn(async (id: string, ownerId: string) => {
      if (id !== WEDDING || ownerId !== OWNER) throw new NotFoundException('Undangan tidak ditemukan');
    }),
  };
  const plans = { assertPublishedDesignFits: vi.fn(async (_id: string, _doc: unknown) => undefined) };
  const templateSettings = { inactive: new Set<string>(), isActive: async (id: string) => !templateSettings.inactive.has(id) };
  return { repo, plans, templateSettings, service: new DesignsService(repo as any, weddings as any, plans as any, templateSettings as any) };
}

function edited(doc: DesignDocument, color: string): DesignDocument {
  const copy = structuredClone(doc);
  copy.theme.colors.primary = color;
  return copy;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T08:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('DesignsService', () => {
  it('creates the starter design on first open', async () => {
    const { service, repo } = setup();
    const design = await service.get(WEDDING, OWNER);
    expect(design.revision).toBe(1);
    expect(design.document).toEqual(designDocumentSchema.parse(SAMPLE_DESIGN));
    await service.get(WEDDING, OWNER);
    expect(repo.docs).toHaveLength(1);
  });

  it('is not reachable for other users', async () => {
    const { service } = setup();
    await expect(service.get(WEDDING, STRANGER)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.save(WEDDING, STRANGER, { revision: 1, document: {} })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('saves a valid document, bumps the revision and stores normalized JSON', async () => {
    const { service, repo } = setup();
    const { document } = await service.get(WEDDING, OWNER);
    const result = await service.save(WEDDING, OWNER, { revision: 1, document: edited(document, '#112233') });
    expect(result.revision).toBe(2);
    expect(repo.docs[0]!.document.theme.colors.primary).toBe('#112233');
    // Defaults were filled in by the schema.
    expect(repo.docs[0]!.document.sections[0]!.hidden).toBe(false);
  });

  it('keeps a published design within its plan', async () => {
    const { service, plans } = setup();
    const { revision } = await service.get(WEDDING, OWNER);
    plans.assertPublishedDesignFits.mockRejectedValueOnce(new Error('over the plan'));
    await expect(service.save(WEDDING, OWNER, { revision, document: SAMPLE_DESIGN })).rejects.toThrow('over the plan');
    expect((await service.get(WEDDING, OWNER)).revision).toBe(revision);
  });

  it('rejects an invalid document with paths under "document."', async () => {
    const { service } = setup();
    const { document } = await service.get(WEDDING, OWNER);
    const broken: any = structuredClone(document);
    broken.sections[0].elements[0].style.color = 'merah';
    broken.sections[1].elements[0].width = -5;
    const err = await service.save(WEDDING, OWNER, { revision: 1, document: broken }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(
      ((err as BadRequestException).getResponse() as { errors: { path: string }[] }).errors.map((e) => e.path),
    ).toEqual(['document.sections.0.elements.0.style.color', 'document.sections.1.elements.0.width']);
  });

  it('rejects a missing document', async () => {
    const { service } = setup();
    await expect(service.save(WEDDING, OWNER, { revision: 1, document: undefined })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects documents over the size limit', async () => {
    const { service } = setup();
    const { document } = await service.get(WEDDING, OWNER);
    const big = structuredClone(document);
    big.sections = Array.from({ length: 50 }, (_, s) => ({
      id: `s${s}`,
      kind: 'custom' as const,
      height: 1000,
      background: { imageFit: 'cover' as const },
      hidden: false,
      elements: Array.from({ length: 5 }, (_, e) => ({
        id: `s${s}e${e}`,
        type: 'text' as const,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        rotation: 0,
        opacity: 1,
        locked: false,
        hidden: false,
        content: 'x'.repeat(5000),
        style: {
          fontFamily: '$body' as const,
          fontSize: 20,
          fontWeight: 400,
          fontStyle: 'normal' as const,
          color: '$text' as const,
          textAlign: 'left' as const,
          lineHeight: 1.2,
          letterSpacing: 0,
          textTransform: 'none' as const,
        },
      })),
    }));
    await expect(service.save(WEDDING, OWNER, { revision: 1, document: big })).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
  });

  it('refuses a save based on an old revision (another tab saved first)', async () => {
    const { service } = setup();
    const { document } = await service.get(WEDDING, OWNER);
    await service.save(WEDDING, OWNER, { revision: 1, document: edited(document, '#111111') });

    const err = await service
      .save(WEDDING, OWNER, { revision: 1, document: edited(document, '#222222') })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({ statusCode: 409, currentRevision: 2 });
  });

  it('takes an automatic snapshot at most every interval and keeps only the newest ones', async () => {
    const { service, repo } = setup();
    const { document } = await service.get(WEDDING, OWNER);

    let revision = 1;
    const save = async (color: string) => {
      const r = await service.save(WEDDING, OWNER, { revision, document: edited(document, color) });
      revision = r.revision;
      return r.autoVersionCreated;
    };

    expect(await save('#000001')).toBe(true); // first save -> snapshot
    vi.advanceTimersByTime(60_000);
    expect(await save('#000002')).toBe(false); // too soon
    vi.advanceTimersByTime(AUTO_VERSION_INTERVAL_MS);
    expect(await save('#000003')).toBe(true);

    for (let i = 0; i < MAX_AUTO_VERSIONS + 5; i++) {
      vi.advanceTimersByTime(AUTO_VERSION_INTERVAL_MS);
      await save(`#0001${String(i).padStart(2, '0')}`);
    }
    expect(repo.versions.filter((v) => v.kind === 'auto')).toHaveLength(MAX_AUTO_VERSIONS);
  });

  it('creates named versions and lists them newest first', async () => {
    const { service } = setup();
    await service.get(WEDDING, OWNER);
    const first = await service.createVersion(WEDDING, OWNER, { label: 'Draf pertama' });
    vi.advanceTimersByTime(1000);
    const second = await service.createVersion(WEDDING, OWNER, { label: null });
    expect(first).toMatchObject({ kind: 'manual', label: 'Draf pertama', revision: 1 });
    expect(first.sizeBytes).toBeGreaterThan(100);
    const list = await service.listVersions(WEDDING, OWNER);
    expect(list.map((v) => v.id)).toEqual([second.id, first.id]);
    expect(list[0]).not.toHaveProperty('document');
  });

  it('restores a version and keeps the replaced design as a snapshot', async () => {
    const { service } = setup();
    const { document } = await service.get(WEDDING, OWNER);
    const v1 = await service.createVersion(WEDDING, OWNER, { label: 'Asli' });
    await service.save(WEDDING, OWNER, { revision: 1, document: edited(document, '#ABCDEF') });

    const restored = await service.restore(WEDDING, OWNER, v1.id);
    expect(restored.revision).toBe(3);
    expect(restored.document.theme.colors.primary).toBe(document.theme.colors.primary);

    const versions = await service.listVersions(WEDDING, OWNER);
    const undo = versions.find((v) => v.label?.startsWith('Sebelum memulihkan'));
    expect(undo).toMatchObject({ kind: 'auto', revision: 2 });
    const undoDoc = await service.getVersion(WEDDING, OWNER, undo!.id);
    expect(undoDoc.document.theme.colors.primary).toBe('#ABCDEF');
  });

  it('applies a template and keeps the replaced design as a version', async () => {
    const { service } = setup();
    const before = await service.get(WEDDING, OWNER);
    const applied = await service.applyTemplate(WEDDING, OWNER, { templateId: 'huruf', variantId: 'lavender', keepContent: false });
    expect(applied.revision).toBe(before.revision + 1);
    expect(applied.document.theme.colors.primary).toBe('#5B3FD9');
    expect(applied.document.sections.map((s) => s.id)).toEqual(['cover', 'opening', 'couple', 'event', 'closing']);

    const versions = await service.listVersions(WEDDING, OWNER);
    expect(versions[0]).toMatchObject({ kind: 'auto', label: 'Sebelum memakai template Huruf (Lavender)', revision: 1 });
    const undo = await service.getVersion(WEDDING, OWNER, versions[0]!.id);
    expect(undo.document).toEqual(before.document);
  });

  it('refuses unknown templates or variants', async () => {
    const { service } = setup();
    await expect(service.applyTemplate(WEDDING, OWNER, { templateId: 'nope', variantId: null, keepContent: true })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.applyTemplate(WEDDING, OWNER, { templateId: 'huruf', variantId: 'nope', keepContent: true })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.applyTemplate(WEDDING, STRANGER, { templateId: 'huruf', variantId: null, keepContent: true })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses templates the admin switched off', async () => {
    const { service, templateSettings } = setup();
    templateSettings.inactive.add('huruf');
    await expect(service.applyTemplate(WEDDING, OWNER, { templateId: 'huruf', variantId: null, keepContent: true })).rejects.toThrow('Template ini sedang tidak tersedia');
    const applied = await service.applyTemplate(WEDDING, OWNER, { templateId: 'sunyi', variantId: null, keepContent: true });
    expect(applied.document.source?.templateId).toBe('sunyi');
  });

  it('keeps added sections when switching template, and only recolours within the same template', async () => {
    const { service } = setup();
    await service.get(WEDDING, OWNER);
    await service.applyTemplate(WEDDING, OWNER, { templateId: 'sekar-jagad', variantId: 'sogan', keepContent: false });
    const withExtra = await service.get(WEDDING, OWNER);
    withExtra.document.sections.splice(-1, 0, {
      id: 'galeri', kind: 'gallery', height: 1200, hidden: false, background: { color: '$background', imageFit: 'cover' },
      elements: [{ id: 'g1', type: 'widget', x: 0, y: 0, width: 900, height: 900, rotation: 0, opacity: 1, locked: false, hidden: false,
        widget: { kind: 'gallery', images: [], layout: 'grid', columns: 3, autoplay: false, gap: 12, radius: 16 },
        style: { fontFamily: '$body', color: '$text', accent: '$primary', surface: '$surface', fontSize: 32 } }],
    });
    await service.save(WEDDING, OWNER, { revision: withExtra.revision, document: withExtra.document });
    vi.advanceTimersByTime(1000); // versions are listed newest first

    const recoloured = await service.applyTemplate(WEDDING, OWNER, { templateId: 'sekar-jagad', variantId: 'wulung', keepContent: true });
    expect(recoloured.document.sections.map((s) => s.id)).toEqual(withExtra.document.sections.map((s) => s.id));
    expect(recoloured.document.theme.colors.background).toBe('#141833');
    expect((await service.listVersions(WEDDING, OWNER))[0]!.label).toBe('Sebelum ganti warna ke Wulung');

    const switched = await service.applyTemplate(WEDDING, OWNER, { templateId: 'huruf', variantId: 'malam', keepContent: true });
    expect(switched.document.sections.map((s) => s.id)).toEqual(['cover', 'opening', 'couple', 'event', 'galeri', 'closing']);
    expect(switched.document.source).toEqual({ templateId: 'huruf', variantId: 'malam' });
  });

  it('404s for an unknown version', async () => {
    const { service } = setup();
    await service.get(WEDDING, OWNER);
    await expect(service.restore(WEDDING, OWNER, randomUUID())).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.getVersion(WEDDING, OWNER, randomUUID())).rejects.toBeInstanceOf(NotFoundException);
  });
});
