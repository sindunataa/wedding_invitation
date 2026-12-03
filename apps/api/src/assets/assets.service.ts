import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { collectAssetIds } from '@wedding/design-schema';
import { ASSET_LIMITS, type AssetDto, type AssetKind, type AssetListResponse, type AssetUrlMap } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import type { AssetRecord } from '../database/schema';
import { DesignsService } from '../designs/designs.service';
import { STORAGE, type Storage } from '../storage/storage';
import { WeddingsService } from '../weddings/weddings.service';
import { AssetsRepository } from './assets.repository';
import { InvalidImageError, processImage } from './image-processor';
import { audioExtension, hasVideoTrack, sniffMedia } from './media-sniffer';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UploadedImage {
  buffer: Buffer;
  originalName: string;
  size: number;
}

@Injectable()
export class AssetsService {
  constructor(
    private readonly repo: AssetsRepository,
    private readonly weddings: WeddingsService,
    private readonly designs: DesignsService,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  async list(weddingId: string, ownerId: string): Promise<AssetListResponse> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const [rows, usage] = await Promise.all([this.repo.listByWedding(weddingId), this.repo.usage(weddingId)]);
    return {
      assets: rows.map((row) => this.toDto(row)),
      usage: { ...usage, maxCount: ASSET_LIMITS.maxWeddingAssets, maxBytes: ASSET_LIMITS.maxWeddingBytes },
    };
  }

  async upload(weddingId: string, ownerId: string, file: UploadedImage | undefined): Promise<AssetDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    if (!file || file.size === 0) {
      throw new BadRequestException('Pilih file gambar untuk diunggah.');
    }
    const usage = await this.repo.usage(weddingId);
    if (usage.count >= ASSET_LIMITS.maxWeddingAssets) {
      throw new UnprocessableEntityException(`Maksimal ${ASSET_LIMITS.maxWeddingAssets} file per undangan. Hapus yang tidak dipakai.`);
    }

    // Audio (background music) and video (backgrounds) are stored as uploaded; the content decides.
    const media = sniffMedia(file.buffer);
    if (media && hasVideoTrack(file.buffer, media)) {
      return this.storeVideo(weddingId, ownerId, file, usage.bytes, media.mime, media.ext);
    }
    if (media) {
      return this.storeAudio(weddingId, ownerId, file, usage.bytes, media.mime, audioExtension(media));
    }
    if (file.size > ASSET_LIMITS.maxUploadBytes) {
      throw new PayloadTooLargeException(`Ukuran foto maksimal ${ASSET_LIMITS.maxUploadBytes / 1024 / 1024} MB.`);
    }

    let image;
    try {
      image = await processImage(file.buffer);
    } catch (err) {
      if (err instanceof InvalidImageError) throw new BadRequestException(err.message);
      throw err;
    }
    const sizeBytes = image.main.length + image.thumb.length;
    if (usage.bytes + sizeBytes > ASSET_LIMITS.maxWeddingBytes) {
      throw new UnprocessableEntityException('Kuota penyimpanan undangan ini penuh. Hapus foto yang tidak dipakai.');
    }

    const id = randomUUID();
    const storageKey = `weddings/${weddingId}/assets/${id}.webp`;
    const thumbKey = `weddings/${weddingId}/assets/${id}-thumb.webp`;
    await this.storage.put(storageKey, image.main, 'image/webp');
    await this.storage.put(thumbKey, image.thumb, 'image/webp');
    try {
      const row = await this.repo.create({
        id,
        weddingId,
        ownerId,
        kind: 'image',
        originalName: file.originalName.slice(0, 200) || 'foto',
        mimeType: 'image/webp',
        width: image.width,
        height: image.height,
        sizeBytes,
        storageKey,
        thumbKey,
      });
      return this.toDto(row);
    } catch (err) {
      await this.storage.delete([storageKey, thumbKey]).catch(() => undefined);
      throw err;
    }
  }

  /**
   * Deletes an asset. Refused (409) while the design still uses it, unless `force` — then the
   * design keeps an `asset:` reference that simply renders nothing.
   */
  async remove(weddingId: string, ownerId: string, assetId: string, force = false): Promise<void> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const asset = UUID.test(assetId) ? await this.repo.findInWedding(weddingId, assetId) : undefined;
    if (!asset) {
      throw new NotFoundException('Foto tidak ditemukan');
    }
    if (!force) {
      const design = await this.designs.findDocument(weddingId);
      if (design && collectAssetIds(design).includes(asset.id)) {
        throw new ConflictException('Foto ini masih dipakai di desain. Ganti fotonya di editor dulu, atau hapus paksa.');
      }
    }
    await this.repo.delete(asset.id);
    await this.storage.delete(asset.thumbKey ? [asset.storageKey, asset.thumbKey] : [asset.storageKey]);
  }

  private async storeAudio(
    weddingId: string,
    ownerId: string,
    file: UploadedImage,
    usedBytes: number,
    mime: string,
    ext: string,
  ): Promise<AssetDto> {
    if (file.size > ASSET_LIMITS.maxAudioBytes) {
      throw new PayloadTooLargeException(`Ukuran audio maksimal ${ASSET_LIMITS.maxAudioBytes / 1024 / 1024} MB.`);
    }
    if (usedBytes + file.size > ASSET_LIMITS.maxWeddingBytes) {
      throw new UnprocessableEntityException('Kuota penyimpanan undangan ini penuh. Hapus file yang tidak dipakai.');
    }
    // MP4/WebM may contain video; it is still played through an <audio> element.
    const storedMime = mime.startsWith('video/') ? mime.replace('video/', 'audio/') : mime;
    const id = randomUUID();
    const storageKey = `weddings/${weddingId}/assets/${id}.${ext}`;
    await this.storage.put(storageKey, file.buffer, storedMime);
    try {
      return this.toDto(
        await this.repo.create({
          id,
          weddingId,
          ownerId,
          kind: 'audio',
          originalName: file.originalName.slice(0, 200) || 'audio',
          mimeType: storedMime,
          width: 0,
          height: 0,
          sizeBytes: file.size,
          storageKey,
          thumbKey: null,
        }),
      );
    } catch (err) {
      await this.storage.delete([storageKey]).catch(() => undefined);
      throw err;
    }
  }

  /** Background video: kept as uploaded (no transcoding), played muted by the invitation. */
  private async storeVideo(
    weddingId: string,
    ownerId: string,
    file: UploadedImage,
    usedBytes: number,
    mime: string,
    ext: string,
  ): Promise<AssetDto> {
    if (file.size > ASSET_LIMITS.maxVideoBytes) {
      throw new PayloadTooLargeException(`Ukuran video maksimal ${ASSET_LIMITS.maxVideoBytes / 1024 / 1024} MB. Perkecil resolusinya (720p cukup untuk latar).`);
    }
    if (usedBytes + file.size > ASSET_LIMITS.maxWeddingBytes) {
      throw new UnprocessableEntityException('Kuota penyimpanan undangan ini penuh. Hapus file yang tidak dipakai.');
    }
    const id = randomUUID();
    const storageKey = `weddings/${weddingId}/assets/${id}.${ext}`;
    await this.storage.put(storageKey, file.buffer, mime);
    try {
      return this.toDto(
        await this.repo.create({
          id,
          weddingId,
          ownerId,
          kind: 'video',
          originalName: file.originalName.slice(0, 200) || 'video',
          mimeType: mime,
          width: 0,
          height: 0,
          sizeBytes: file.size,
          storageKey,
          thumbKey: null,
        }),
      );
    } catch (err) {
      await this.storage.delete([storageKey]).catch(() => undefined);
      throw err;
    }
  }

  /** URLs for `asset:<id>` references (only assets of this wedding; unknown ids are skipped). */
  async urlMap(weddingId: string, ids: string[]): Promise<AssetUrlMap> {
    const rows = await this.repo.findMany(weddingId, ids.filter((id) => UUID.test(id)));
    return Object.fromEntries(
      rows.map((row) => [
        row.id,
        { url: this.storage.publicUrl(row.storageKey), kind: row.kind as AssetKind, width: row.width, height: row.height },
      ]),
    );
  }

  private toDto(row: AssetRecord): AssetDto {
    return {
      id: row.id,
      kind: row.kind as AssetKind,
      ref: `asset:${row.id}`,
      url: this.storage.publicUrl(row.storageKey),
      thumbUrl: row.thumbKey ? this.storage.publicUrl(row.thumbKey) : null,
      width: row.width,
      height: row.height,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      originalName: row.originalName,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
