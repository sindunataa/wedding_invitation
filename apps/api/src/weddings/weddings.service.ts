import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type ApiErrorResponse,
  type CoupleInput,
  type CreateWeddingInput,
  type EventsInput,
  getPublishIssues,
  type PublicWeddingInfo,
  type SlugAvailabilityResponse,
  slugSchema,
  type UpdateWeddingInput,
  type WeddingDetailDto,
  type WeddingSummaryDto,
} from '@wedding/types';
import { STORAGE, type Storage } from '../storage/storage';
import { toDetailDto, toPublicInfo, toSummaryDto } from './wedding.mapper';
import { type WeddingAggregate, WeddingsRepository } from './weddings.repository';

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

@Injectable()
export class WeddingsService {
  constructor(
    private readonly repo: WeddingsRepository,
    @Inject(STORAGE) private readonly storage: Storage,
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

  async updateCouple(id: string, ownerId: string, couple: CoupleInput): Promise<WeddingDetailDto> {
    const current = toDetailDto(await this.loadOwned(id, ownerId));
    this.assertStillPublishable({ ...current, couple });
    await this.repo.replaceCouple(id, couple);
    return this.get(id, ownerId);
  }

  async replaceEvents(id: string, ownerId: string, input: EventsInput): Promise<WeddingDetailDto> {
    const current = toDetailDto(await this.loadOwned(id, ownerId));
    this.assertStillPublishable({
      ...current,
      events: input.events.map((event, i) => ({ ...event, id: String(i) })),
    });
    await this.repo.replaceEvents(id, input.events);
    return this.get(id, ownerId);
  }

  async publish(id: string, ownerId: string): Promise<WeddingDetailDto> {
    const aggregate = await this.loadOwned(id, ownerId);
    const issues = getPublishIssues(toDetailDto(aggregate));
    if (issues.length > 0) {
      throw notReady('Undangan belum siap dipublikasikan', issues);
    }
    if (!aggregate.wedding.plan) {
      const body: ApiErrorResponse = {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        message: 'Pilih paket dulu sebelum mempublikasikan undangan',
        error: 'Payment Required',
      };
      throw new HttpException(body, HttpStatus.PAYMENT_REQUIRED);
    }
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

  /** Public invitation data; drafts look exactly like addresses that do not exist. */
  async getPublished(slug: string): Promise<{ weddingId: string; wedding: PublicWeddingInfo }> {
    const parsed = slugSchema.safeParse(slug);
    const aggregate = parsed.success ? await this.repo.findBySlug(parsed.data) : undefined;
    if (!aggregate || aggregate.wedding.status !== 'published') {
      throw new NotFoundException(NOT_FOUND);
    }
    return { weddingId: aggregate.wedding.id, wedding: toPublicInfo(aggregate) };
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
