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
import { ASSET_LIMITS, type AssetDto, type AssetListResponse, type AssetUrlMap } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import type { AssetRecord } from '../database/schema';
import { DesignsService } from '../designs/designs.service';
import { STORAGE, type Storage } from '../storage/storage';
import { WeddingsService } from '../weddings/weddings.service';
import { AssetsRepository } from './assets.repository';
import { InvalidImageError, processImage } from './image-processor';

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
    if (file.size > ASSET_LIMITS.maxUploadBytes) {
      throw new PayloadTooLargeException(`Ukuran file maksimal ${ASSET_LIMITS.maxUploadBytes / 1024 / 1024} MB.`);
    }
    const usage = await this.repo.usage(weddingId);
    if (usage.count >= ASSET_LIMITS.maxWeddingAssets) {
      throw new UnprocessableEntityException(`Maksimal ${ASSET_LIMITS.maxWeddingAssets} foto per undangan. Hapus foto yang tidak dipakai.`);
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
    await this.storage.delete([asset.storageKey, asset.thumbKey]);
  }

  /** URLs for `asset:<id>` references (only assets of this wedding; unknown ids are skipped). */
  async urlMap(weddingId: string, ids: string[]): Promise<AssetUrlMap> {
    const rows = await this.repo.findMany(weddingId, ids.filter((id) => UUID.test(id)));
    return Object.fromEntries(
      rows.map((row) => [row.id, { url: this.storage.publicUrl(row.storageKey), width: row.width, height: row.height }]),
    );
  }

  private toDto(row: AssetRecord): AssetDto {
    return {
      id: row.id,
      ref: `asset:${row.id}`,
      url: this.storage.publicUrl(row.storageKey),
      thumbUrl: this.storage.publicUrl(row.thumbKey),
      width: row.width,
      height: row.height,
      sizeBytes: row.sizeBytes,
      originalName: row.originalName,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
