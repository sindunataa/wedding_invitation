import {
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type ApiErrorResponse,
  checkIdentity,
  type CoupleInput,
  type CreateWeddingInput,
  type EventsInput,
  getPublishIssues,
  identityOf,
  PREVIEW_LINK_DAYS,
  type PublicWeddingInfo,
  sameIdentity,
  type SlugAvailabilityResponse,
  slugSchema,
  type UpdateWeddingInput,
  type WeddingDetailDto,
  type WeddingSummaryDto,
} from '@wedding/types';
import { PlansService, planRequired } from '../plans/plans.service';
import { STORAGE, type Storage } from '../storage/storage';
import { generatePreviewToken, PREVIEW_TOKEN } from './preview-token';
import type { WeddingRecord } from '../database/schema';
import { lifecycleOf, toDetailDto, toPublicInfo, toSummaryDto } from './wedding.mapper';
import {
  type IdentityUpdate,
  NoCorrectionLeftError,
  type WeddingAggregate,
  WeddingsRepository,
} from './weddings.repository';

/** Abuse guard until plans (Phase 10) decide the real limit. */
export const MAX_WEDDINGS_PER_USER = 20;

const NOT_FOUND = 'Undangan tidak ditemukan';
const SLUG_TAKEN = 'Alamat ini sudah dipakai undangan lain';

function slugTaken(): ConflictException {
  const body: ApiErrorResponse = {
    statusCode: 409,
    message: SLUG_TAKEN,
    error: 'Conflict',
    errors: [{ path: 'slug', message: SLUG_TAKEN }],
  };
  return new ConflictException(body);
}

function notReady(message: string, issues: string[]): UnprocessableEntityException {
  const body: ApiErrorResponse = {
    statusCode: 422,
    message,
    error: 'Unprocessable Entity',
    errors: issues.map((issue) => ({ path: 'publish', message: issue })),
  };
  return new UnprocessableEntityException(body);
}

/** 402: the names/dates are locked and no correction is left (`errors[].path = "identity"`). */
function identityLocked(changes: string[]): HttpException {
  const body: ApiErrorResponse = {
    statusCode: HttpStatus.PAYMENT_REQUIRED,
    message:
      'Nama mempelai dan tanggal acara terkunci setelah bayar, dan jatah koreksi sudah habis. Beli add-on Koreksi nama/tanggal di tab Paket.',
    error: 'Payment Required',
    errors: changes.map((change) => ({ path: 'identity', message: change })),
  };
  return new HttpException(body, HttpStatus.PAYMENT_REQUIRED);
}

/** 409: the edit would use a correction; send it again with ?useCorrection=true to confirm. */
function correctionNeeded(left: number, changes: string[]): ConflictException {
  const body: ApiErrorResponse = {
    statusCode: HttpStatus.CONFLICT,
    message: `Perubahan ini memakai 1 jatah koreksi nama/tanggal (sisa ${left}).`,
    error: 'Conflict',
    errors: changes.map((change) => ({ path: 'identityCorrection', message: change })),
  };
  return new ConflictException(body);
}

@Injectable()
export class WeddingsService {
  constructor(
    private readonly repo: WeddingsRepository,
    @Inject(STORAGE) private readonly storage: Storage,
    private readonly plans: PlansService,
  ) {}

  async list(ownerId: string): Promise<WeddingSummaryDto[]> {
    const rows = await this.repo.listByOwner(ownerId);
    return rows.map((row) => toSummaryDto(row, row.firstEventDate));
  }

  async create(ownerId: string, input: CreateWeddingInput): Promise<WeddingDetailDto> {
    if ((await this.repo.countByOwner(ownerId)) >= MAX_WEDDINGS_PER_USER) {
      throw new ForbiddenException(`Maksimal ${MAX_WEDDINGS_PER_USER} undangan per akun`);
    }
    const created = await this.repo.create({
      ownerId,
      slug: input.slug,
      title: `${input.groomNickname} & ${input.brideNickname}`,
      groomNickname: input.groomNickname,
      brideNickname: input.brideNickname,
    });
    if (!created) {
      throw slugTaken();
    }
    return this.get(created.id, ownerId);
  }

  async get(id: string, ownerId: string): Promise<WeddingDetailDto> {
    return toDetailDto(await this.loadOwned(id, ownerId));
  }

  async update(id: string, ownerId: string, input: UpdateWeddingInput): Promise<WeddingDetailDto> {
    await this.loadOwned(id, ownerId);
    if (!(await this.repo.updateBasic(id, input))) {
      throw slugTaken();
    }
    return this.get(id, ownerId);
  }

  async updateCouple(id: string, ownerId: string, couple: CoupleInput, useCorrection = false): Promise<WeddingDetailDto> {
    const aggregate = await this.loadOwned(id, ownerId);
    const current = toDetailDto(aggregate);
    const next = { ...current, couple };
    this.assertStillPublishable(next);
    const { update, changes } = this.identityUpdate(aggregate.wedding, current, next, useCorrection);
    await this.saveWithIdentity(changes, () => this.repo.replaceCouple(id, couple, update));
    return this.get(id, ownerId);
  }

  async replaceEvents(id: string, ownerId: string, input: EventsInput, useCorrection = false): Promise<WeddingDetailDto> {
    const aggregate = await this.loadOwned(id, ownerId);
    const current = toDetailDto(aggregate);
    const next = { ...current, events: input.events.map((event, i) => ({ ...event, id: String(i) })) };
    this.assertStillPublishable(next);
    const { update, changes } = this.identityUpdate(aggregate.wedding, current, next, useCorrection);
    await this.saveWithIdentity(changes, () => this.repo.replaceEvents(id, input.events, update));
    return this.get(id, ownerId);
  }

  async publish(id: string, ownerId: string): Promise<WeddingDetailDto> {
    const aggregate = await this.loadOwned(id, ownerId);
    const issues = getPublishIssues(toDetailDto(aggregate));
    if (issues.length > 0) {
      throw notReady('Undangan belum siap dipublikasikan', issues);
    }
    if (!aggregate.wedding.plan) {
      throw planRequired('Pilih paket dulu sebelum mempublikasikan undangan');
    }
    await this.plans.assertDesignFits(id, aggregate.wedding.plan);
    if (aggregate.wedding.status !== 'published') {
      await this.repo.setStatus(id, 'published', new Date());
    }
    return this.get(id, ownerId);
  }

  async unpublish(id: string, ownerId: string): Promise<WeddingDetailDto> {
    await this.loadOwned(id, ownerId);
    await this.repo.setStatus(id, 'draft', null);
    return this.get(id, ownerId);
  }

  async remove(id: string, ownerId: string): Promise<void> {
    await this.loadOwned(id, ownerId);
    await this.repo.delete(id);
    // Rows cascade in the database; the uploaded files live in Storage and go here.
    await this.storage.deletePrefix(`weddings/${id}/`);
  }

  /** For the live "is this address free?" check in the forms. */
  async checkSlug(slug: string, exceptWeddingId?: string): Promise<SlugAvailabilityResponse> {
    const parsed = slugSchema.safeParse(slug);
    if (!parsed.success) {
      return { slug, available: false, reason: parsed.error.issues[0]?.message };
    }
    const taken = await this.repo.slugTaken(parsed.data, exceptWeddingId);
    return taken
      ? { slug: parsed.data, available: false, reason: SLUG_TAKEN }
      : { slug: parsed.data, available: true };
  }

  /**
   * Public invitation data; drafts look exactly like addresses that do not exist. Past the active
   * period an invitation without Simpan Selamanya answers 410; an archived one still reads, but
   * `write` (RSVP, new wishes) is refused.
   */
  async getPublished(
    slug: string,
    purpose: 'read' | 'write' = 'read',
  ): Promise<{ weddingId: string; wedding: PublicWeddingInfo }> {
    const parsed = slugSchema.safeParse(slug);
    const aggregate = parsed.success ? await this.repo.findBySlug(parsed.data) : undefined;
    if (!aggregate || aggregate.wedding.status !== 'published') {
      throw new NotFoundException(NOT_FOUND);
    }
    const { phase } = lifecycleOf(aggregate);
    if (phase === 'ended') {
      throw new GoneException('Masa aktif undangan ini sudah berakhir.');
    }
    if (phase === 'archived' && purpose === 'write') {
      throw new ForbiddenException('Undangan ini sudah menjadi arsip kenangan. RSVP dan ucapan baru sudah ditutup.');
    }
    return {
      weddingId: aggregate.wedding.id,
      wedding: { ...toPublicInfo(aggregate), ...(phase === 'archived' && { archived: true }) },
    };
  }

  /** A new shareable preview link (the old one stops working). */
  async createPreviewLink(id: string, ownerId: string): Promise<WeddingDetailDto> {
    await this.loadOwned(id, ownerId);
    const expiresAt = new Date(Date.now() + PREVIEW_LINK_DAYS * 24 * 60 * 60 * 1000);
    await this.repo.setPreviewLink(id, { token: generatePreviewToken(), expiresAt });
    return this.get(id, ownerId);
  }

  async deletePreviewLink(id: string, ownerId: string): Promise<WeddingDetailDto> {
    await this.loadOwned(id, ownerId);
    await this.repo.setPreviewLink(id, null);
    return this.get(id, ownerId);
  }

  /**
   * Data for a shared preview, draft or not and paid or not. Unknown and expired links look the
   * same (404), so tokens cannot be probed.
   */
  async getPreview(token: string): Promise<{ weddingId: string; wedding: PublicWeddingInfo }> {
    const aggregate = PREVIEW_TOKEN.test(token) ? await this.repo.findByPreviewToken(token) : undefined;
    const expiresAt = aggregate?.wedding.previewExpiresAt;
    if (!aggregate || !expiresAt || expiresAt <= new Date()) {
      throw new NotFoundException('Link pratinjau tidak berlaku. Minta link baru kepada mempelai.');
    }
    return { weddingId: aggregate.wedding.id, wedding: { ...toPublicInfo(aggregate), preview: true } };
  }

  /** The invitation's data by id whatever its status, for ushers (who are not the owner). */
  async getInfoById(id: string): Promise<PublicWeddingInfo> {
    const aggregate = await this.repo.findById(id);
    if (!aggregate) throw new NotFoundException(NOT_FOUND);
    return toPublicInfo(aggregate);
  }

  /** Cheap ownership check for other modules (designs, later guests, ...). 404 when not owned. */
  async assertOwned(id: string, ownerId: string): Promise<void> {
    if ((await this.repo.findOwnerId(id)) !== ownerId) {
      throw new NotFoundException(NOT_FOUND);
    }
  }

  /** Someone else's wedding is reported as missing, not forbidden, so ids cannot be probed. */
  private async loadOwned(id: string, ownerId: string): Promise<WeddingAggregate> {
    const aggregate = await this.repo.findById(id);
    if (!aggregate || aggregate.wedding.ownerId !== ownerId) {
      throw new NotFoundException(NOT_FOUND);
    }
    return aggregate;
  }

  /**
   * Kunci nama/tanggal for a paid wedding. `update` is what to store with the edit (none when
   * nothing changes in the lock); `changes` are the edits that use a correction. Throws 409 for a
   * change the owner has not confirmed yet and 402 when no correction is left.
   */
  private identityUpdate(
    wedding: WeddingRecord,
    current: WeddingDetailDto,
    next: WeddingDetailDto,
    useCorrection: boolean,
  ): { update?: IdentityUpdate; changes: string[] } {
    if (!wedding.plan) return { changes: [] };
    // Not locked yet = first edit since payment: the current data is what was paid for.
    const locked = wedding.identityLock ?? identityOf(current);
    const { changes, lock } = checkIdentity(locked, identityOf(next));
    if (changes.length === 0) {
      const unchanged = wedding.identityLock !== null && sameIdentity(lock, wedding.identityLock);
      return { update: unchanged ? undefined : { lock, useCorrection: false }, changes };
    }
    if (wedding.identityCorrectionsLeft <= 0) throw identityLocked(changes);
    if (!useCorrection) throw correctionNeeded(wedding.identityCorrectionsLeft, changes);
    return { update: { lock: identityOf(next), useCorrection: true }, changes };
  }

  /** Runs the save; a last correction used up meanwhile by another request turns into the 402. */
  private async saveWithIdentity(changes: string[], save: () => Promise<void>): Promise<void> {
    try {
      await save();
    } catch (err) {
      if (err instanceof NoCorrectionLeftError) throw identityLocked(changes);
      throw err;
    }
  }

  /** A published invitation must stay complete; edits that would break it are refused. */
  private assertStillPublishable(next: WeddingDetailDto): void {
    if (next.status !== 'published') {
      return;
    }
    const issues = getPublishIssues(next);
    if (issues.length > 0) {
      throw notReady(
        'Undangan sedang dipublikasikan. Batalkan publikasi dulu untuk mengosongkan data ini.',
        issues,
      );
    }
  }
}
