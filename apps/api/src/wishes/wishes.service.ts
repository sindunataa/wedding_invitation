import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { visibleSections, type Widget } from '@wedding/design-schema';
import {
  type CreateWishInput,
  type OwnerWishDto,
  type OwnerWishListResponse,
  WISH_LIMITS,
  type WishDto,
  type WishListResponse,
  type WishMediaKind,
} from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { audioExtension, sniffMedia } from '../assets/media-sniffer';
import type { WishRecord } from '../database/schema';
import { DesignsService } from '../designs/designs.service';
import { PlansService } from '../plans/plans.service';
import { STORAGE, type Storage } from '../storage/storage';
import { WeddingsService } from '../weddings/weddings.service';
import { WishesRepository } from './wishes.repository';

export const MAX_WISHES_PER_WEDDING = 2000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Recorders stop a little after the limit; allow that much slack. */
const DURATION_SLACK_MS = 1500;

type WishesWidget = Extract<Widget, { kind: 'wishes' }>;

export interface UploadedRecording {
  buffer: Buffer;
  size: number;
}

@Injectable()
export class WishesService {
  constructor(
    private readonly repo: WishesRepository,
    private readonly weddings: WeddingsService,
    private readonly designs: DesignsService,
    @Inject(STORAGE) private readonly storage: Storage,
    private readonly plans: PlansService,
  ) {}

  // ------------------------------------------------------------------ guests

  async listPublic(slug: string, before?: string): Promise<WishListResponse> {
    const { weddingId } = await this.weddings.getPublished(slug);
    const beforeDate = before && !Number.isNaN(Date.parse(before)) ? new Date(before) : undefined;
    const rows = await this.repo.listPublic(weddingId, beforeDate, WISH_LIMITS.pageSize + 1);
    const page = rows.slice(0, WISH_LIMITS.pageSize);
    return {
      wishes: page.map((row) => this.toDto(row)),
      nextBefore: rows.length > WISH_LIMITS.pageSize ? page.at(-1)!.createdAt.toISOString() : null,
    };
  }

  async create(slug: string, input: CreateWishInput, file?: UploadedRecording): Promise<WishDto> {
    if (input.website) {
      throw new BadRequestException('Ucapan tidak bisa dikirim.');
    }
    const { weddingId } = await this.weddings.getPublished(slug, 'write');
    const widget = await this.findWidget(weddingId);
    if (!widget) {
      throw new ForbiddenException('Ucapan belum diaktifkan di undangan ini.');
    }
    if ((await this.repo.counts(weddingId)).total >= MAX_WISHES_PER_WEDDING) {
      throw new UnprocessableEntityException('Kotak ucapan sudah penuh.');
    }

    const id = randomUUID();
    let media: Pick<WishRecord, 'mediaKind' | 'mediaKey' | 'mediaMime' | 'mediaSize' | 'mediaDurationMs'> = {
      mediaKind: 'none',
      mediaKey: null,
      mediaMime: null,
      mediaSize: null,
      mediaDurationMs: null,
    };

    if (input.mediaKind === 'none') {
      if (!input.message) throw new BadRequestException('Tulis ucapan atau rekam pesan suara/video.');
    } else {
      if (!(await this.plans.allows(weddingId, 'mediaWishes'))) {
        throw new ForbiddenException('Ucapan suara/video tidak tersedia di undangan ini. Tulis ucapan saja.');
      }
      media = await this.storeRecording(weddingId, id, input.mediaKind, input.durationMs, widget, file);
    }

    try {
      const row = await this.repo.create({ id, weddingId, guestName: input.guestName, message: input.message, ...media });
      return this.toDto(row);
    } catch (err) {
      if (media.mediaKey) await this.storage.delete([media.mediaKey]).catch(() => undefined);
      throw err;
    }
  }

  // ------------------------------------------------------------------ owner

  async listForOwner(weddingId: string, ownerId: string): Promise<OwnerWishListResponse> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const [rows, counts] = await Promise.all([this.repo.listAll(weddingId, MAX_WISHES_PER_WEDDING), this.repo.counts(weddingId)]);
    return { wishes: rows.map((row) => this.toOwnerDto(row)), counts };
  }

  async setHidden(weddingId: string, ownerId: string, wishId: string, hidden: boolean): Promise<OwnerWishDto> {
    const wish = await this.ownedWish(weddingId, ownerId, wishId);
    return this.toOwnerDto((await this.repo.setHidden(wish.id, hidden))!);
  }

  async remove(weddingId: string, ownerId: string, wishId: string): Promise<void> {
    const wish = await this.ownedWish(weddingId, ownerId, wishId);
    await this.repo.delete(wish.id);
    if (wish.mediaKey) await this.storage.delete([wish.mediaKey]);
  }

  // ------------------------------------------------------------------ helpers

  /** The first visible "wishes" widget of the published design decides what guests may send. */
  private async findWidget(weddingId: string): Promise<WishesWidget | undefined> {
    const doc = await this.designs.findDocument(weddingId);
    if (!doc) return undefined;
    for (const section of visibleSections(doc)) {
      for (const el of section.elements) {
        if (el.type === 'widget' && el.widget.kind === 'wishes') return el.widget;
      }
    }
    return undefined;
  }

  private async storeRecording(
    weddingId: string,
    id: string,
    kind: WishMediaKind,
    durationMs: number | undefined,
    widget: WishesWidget,
    file: UploadedRecording | undefined,
  ) {
    if (kind === 'audio' && !widget.allowAudio) throw new ForbiddenException('Pesan suara tidak diaktifkan.');
    if (kind === 'video' && !widget.allowVideo) throw new ForbiddenException('Pesan video tidak diaktifkan.');
    if (!file || file.size === 0) throw new BadRequestException('Rekaman tidak terkirim. Coba rekam ulang.');

    const sniffed = sniffMedia(file.buffer);
    if (!sniffed || (kind === 'video' && sniffed.family !== 'av')) {
      throw new BadRequestException('Format rekaman tidak dikenali.');
    }
    const maxSeconds = kind === 'audio' ? widget.maxAudioSeconds : widget.maxVideoSeconds;
    if (durationMs !== undefined && durationMs > maxSeconds * 1000 + DURATION_SLACK_MS) {
      throw new BadRequestException(`Rekaman maksimal ${maxSeconds} detik.`);
    }
    const rate = kind === 'audio' ? WISH_LIMITS.audioBytesPerSecond : WISH_LIMITS.videoBytesPerSecond;
    const maxBytes = Math.min(WISH_LIMITS.maxUploadBytes, maxSeconds * rate + 64 * 1024);
    if (file.size > maxBytes) {
      throw new PayloadTooLargeException(`Rekaman terlalu besar untuk ${maxSeconds} detik. Coba rekam lebih singkat.`);
    }

    // Voice notes recorded as WebM/MP4 hold only audio; label them so <audio> plays them.
    const mime = kind === 'audio' ? sniffed.mime.replace('video/', 'audio/') : sniffed.mime;
    const key = `weddings/${weddingId}/wishes/${id}.${kind === 'audio' ? audioExtension(sniffed) : sniffed.ext}`;
    await this.storage.put(key, file.buffer, mime);
    return {
      mediaKind: kind,
      mediaKey: key,
      mediaMime: mime,
      mediaSize: file.size,
      mediaDurationMs: durationMs === undefined ? null : Math.min(durationMs, maxSeconds * 1000),
    };
  }

  private async ownedWish(weddingId: string, ownerId: string, wishId: string): Promise<WishRecord> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const wish = UUID.test(wishId) ? await this.repo.findInWedding(weddingId, wishId) : undefined;
    if (!wish) throw new NotFoundException('Ucapan tidak ditemukan');
    return wish;
  }

  private toDto(row: WishRecord): WishDto {
    return {
      id: row.id,
      guestName: row.guestName,
      message: row.message,
      media:
        row.mediaKind !== 'none' && row.mediaKey
          ? {
              kind: row.mediaKind as WishMediaKind,
              url: this.storage.publicUrl(row.mediaKey),
              mimeType: row.mediaMime ?? '',
              durationMs: row.mediaDurationMs,
            }
          : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toOwnerDto(row: WishRecord): OwnerWishDto {
    return { ...this.toDto(row), hidden: row.hidden, sizeBytes: row.mediaSize };
  }
}
