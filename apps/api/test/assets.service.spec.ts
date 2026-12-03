import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { designDocumentSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import { ASSET_LIMITS } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AssetsService } from '../src/assets/assets.service';
import type { AssetRecord } from '../src/database/schema';
import { LocalStorage } from '../src/storage/local.storage';

const OWNER = randomUUID();
const STRANGER = randomUUID();
const WEDDING = randomUUID();

class FakeAssetsRepository {
  rows: AssetRecord[] = [];
  async create(row: Omit<AssetRecord, 'createdAt'>) {
    const created = { ...row, createdAt: new Date() };
    this.rows.push(created);
    return created;
  }
  async listByWedding(weddingId: string) {
    return this.rows.filter((r) => r.weddingId === weddingId).reverse();
  }
  async findInWedding(weddingId: string, id: string) {
    return this.rows.find((r) => r.weddingId === weddingId && r.id === id);
  }
  async findMany(weddingId: string, ids: string[]) {
    return this.rows.filter((r) => r.weddingId === weddingId && ids.includes(r.id));
  }
  async usage(weddingId: string) {
    const rows = this.rows.filter((r) => r.weddingId === weddingId);
    return { count: rows.length, bytes: rows.reduce((n, r) => n + r.sizeBytes, 0) };
  }
  async delete(id: string) {
    this.rows = this.rows.filter((r) => r.id !== id);
  }
}

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'wedding-assets-'));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

function setup(design: unknown = null) {
  const repo = new FakeAssetsRepository();
  const storage = new LocalStorage(dir, 'http://localhost:3001/files');
  const weddings = {
    assertOwned: vi.fn(async (id: string, owner: string) => {
      if (id !== WEDDING || owner !== OWNER) throw new NotFoundException('Undangan tidak ditemukan');
    }),
  };
  const designs = { findDocument: vi.fn(async () => design) };
  return { repo, storage, service: new AssetsService(repo as any, weddings as any, designs as any, storage) };
}

/** A real JPEG with EXIF orientation 6 (rotate 90°) and GPS-like metadata. */
async function photo(width = 3000, height = 2000): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 80 } } })
    .jpeg()
    .withMetadata({ orientation: 6, exif: { IFD0: { Copyright: 'rahasia' } } })
    .toBuffer();
}

const file = (buffer: Buffer, originalName = 'foto.jpg') => ({ buffer, originalName, size: buffer.length });

describe('AssetsService', () => {
  it('stores a WebP no larger than the limit plus a thumbnail, orientation applied, metadata dropped', async () => {
    const { service, repo } = setup();
    const asset = await service.upload(WEDDING, OWNER, file(await photo()));

    // 3000x2000 rotated by EXIF -> portrait, then fitted into 2400.
    expect([asset.width, asset.height]).toEqual([1600, 2400]);
    expect(asset.ref).toBe(`asset:${asset.id}`);
    expect(asset.url).toBe(`http://localhost:3001/files/weddings/${WEDDING}/assets/${asset.id}.webp`);
    expect(asset.thumbUrl).toMatch(/-thumb\.webp$/);

    const row = repo.rows[0]!;
    const main = await readFile(join(dir, row.storageKey));
    const thumb = await readFile(join(dir, row.thumbKey!));
    const mainMeta = await sharp(main).metadata();
    const thumbMeta = await sharp(thumb).metadata();
    expect(mainMeta.format).toBe('webp');
    expect(mainMeta.exif).toBeUndefined();
    expect(Math.max(thumbMeta.width!, thumbMeta.height!)).toBe(ASSET_LIMITS.thumbSide);
    expect(asset.sizeBytes).toBe(main.length + thumb.length);
  });

  it('does not enlarge small images', async () => {
    const { service } = setup();
    const small = await sharp({ create: { width: 300, height: 200, channels: 3, background: '#ffffff' } }).png().toBuffer();
    const asset = await service.upload(WEDDING, OWNER, file(small, 'kecil.png'));
    expect([asset.width, asset.height]).toEqual([300, 200]);
  });

  it('rejects files that are not images, whatever their name says', async () => {
    const { service, repo } = setup();
    await expect(service.upload(WEDDING, OWNER, file(Buffer.from('<?php echo 1; ?>'), 'foto.jpg'))).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.upload(WEDDING, OWNER, undefined)).rejects.toThrow('Pilih file gambar');
    expect(repo.rows).toHaveLength(0);
  });

  it('rejects oversized uploads and enforces the per-wedding count', async () => {
    const { service, repo } = setup();
    const big = { buffer: Buffer.alloc(1), originalName: 'x.jpg', size: ASSET_LIMITS.maxUploadBytes + 1 };
    await expect(service.upload(WEDDING, OWNER, big)).rejects.toBeInstanceOf(PayloadTooLargeException);

    repo.rows = Array.from({ length: ASSET_LIMITS.maxWeddingAssets }, () => ({
      id: randomUUID(), weddingId: WEDDING, ownerId: OWNER, kind: 'image', originalName: 'x', mimeType: 'image/webp',
      width: 1, height: 1, sizeBytes: 1, storageKey: 'k', thumbKey: 't', createdAt: new Date(),
    }));
    await expect(service.upload(WEDDING, OWNER, file(await photo(100, 100)))).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it("is not reachable for other people's weddings", async () => {
    const { service } = setup();
    await expect(service.upload(WEDDING, STRANGER, file(await photo(10, 10)))).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.list(WEDDING, STRANGER)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists with usage and resolves asset references to URLs', async () => {
    const { service } = setup();
    const a = await service.upload(WEDDING, OWNER, file(await photo(400, 300)));
    // EXIF orientation 6 turns the 400x300 photo upright.
    expect([a.width, a.height]).toEqual([300, 400]);
    const list = await service.list(WEDDING, OWNER);
    expect(list.assets.map((x) => x.id)).toEqual([a.id]);
    expect(list.usage).toMatchObject({ count: 1, maxCount: ASSET_LIMITS.maxWeddingAssets });
    expect(await service.urlMap(WEDDING, [a.id, 'bukan-uuid', randomUUID()])).toEqual({
      [a.id]: { url: a.url, kind: 'image', width: a.width, height: a.height },
    });
  });

  it('refuses to delete a photo the design uses unless forced, and removes the files', async () => {
    const doc = designDocumentSchema.parse(SAMPLE_DESIGN);
    const { service, repo } = setup(doc);
    const a = await service.upload(WEDDING, OWNER, file(await photo(400, 300)));
    doc.sections[0]!.background.image = a.ref;
    const row = repo.rows[0]!;

    await expect(service.remove(WEDDING, OWNER, a.id)).rejects.toBeInstanceOf(ConflictException);
    await service.remove(WEDDING, OWNER, a.id, true);
    expect(repo.rows).toHaveLength(0);
    await expect(stat(join(dir, row.storageKey))).rejects.toThrow();
    await expect(service.remove(WEDDING, OWNER, a.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(WEDDING, OWNER, 'bukan-uuid')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('AssetsService audio', () => {
  /** Minimal MP3: an ID3 header followed by padding (enough for the sniffer). */
  const mp3 = Buffer.concat([Buffer.from('ID3\x04\x00\x00\x00\x00\x00\x00', 'latin1'), Buffer.alloc(2048)]);

  it('stores music as uploaded, without thumbnail', async () => {
    const { service, repo } = setup();
    const asset = await service.upload(WEDDING, OWNER, file(mp3, 'lagu.mp3'));
    expect(asset).toMatchObject({ kind: 'audio', mimeType: 'audio/mpeg', thumbUrl: null, width: 0, height: 0 });
    expect(asset.url).toMatch(/\.mp3$/);
    const stored = await readFile(join(dir, repo.rows[0]!.storageKey));
    expect(stored.equals(mp3)).toBe(true);
    expect(await service.urlMap(WEDDING, [asset.id])).toEqual({ [asset.id]: { url: asset.url, kind: 'audio', width: 0, height: 0 } });
    await service.remove(WEDDING, OWNER, asset.id);
    expect(repo.rows).toHaveLength(0);
  });

  it('limits audio size separately', async () => {
    const { service } = setup();
    const big = { buffer: mp3, originalName: 'lagu.mp3', size: ASSET_LIMITS.maxAudioBytes + 1 };
    await expect(service.upload(WEDDING, OWNER, big)).rejects.toBeInstanceOf(PayloadTooLargeException);
  });
});

describe('AssetsService video', () => {
  /** An MP4/MOV skeleton: ftyp box, then a handler box of the given type (all the sniffer reads). */
  const mp4 = (brand: string, handler: 'vide' | 'soun') =>
    Buffer.concat([
      Buffer.from(`\x00\x00\x00\x18ftyp${brand}\x00\x00\x00\x00isom`, 'latin1'),
      Buffer.from(`\x00\x00\x00\x21hdlr\x00\x00\x00\x00\x00\x00\x00\x00${handler}`, 'latin1'),
      Buffer.alloc(2048),
    ]);

  it('stores background video as uploaded and tells it apart from music in an MP4 container', async () => {
    const { service } = setup();
    const video = await service.upload(WEDDING, OWNER, file(mp4('isom', 'vide'), 'pantai.mp4'));
    expect(video).toMatchObject({ kind: 'video', mimeType: 'video/mp4', thumbUrl: null });
    expect(video.url).toMatch(/\.mp4$/);
    const music = await service.upload(WEDDING, OWNER, file(mp4('isom', 'soun'), 'lagu.mp4'));
    expect(music).toMatchObject({ kind: 'audio', mimeType: 'audio/mp4' });
    const iphone = await service.upload(WEDDING, OWNER, file(mp4('qt  ', 'vide'), 'IMG_0001.MOV'));
    expect(iphone).toMatchObject({ kind: 'video', mimeType: 'video/quicktime' });
    expect(iphone.url).toMatch(/\.mov$/);
    expect((await service.urlMap(WEDDING, [video.id]))[video.id]?.kind).toBe('video');
  });

  it('recognises WebM video by its codec', async () => {
    const { service } = setup();
    const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from('....V_VP9....', 'latin1'), Buffer.alloc(512)]);
    expect(await service.upload(WEDDING, OWNER, file(webm, 'latar.webm'))).toMatchObject({ kind: 'video', mimeType: 'video/webm' });
  });

  it('limits video size separately', async () => {
    const { service } = setup();
    const big = { buffer: mp4('isom', 'vide'), originalName: 'besar.mp4', size: ASSET_LIMITS.maxVideoBytes + 1 };
    await expect(service.upload(WEDDING, OWNER, big)).rejects.toBeInstanceOf(PayloadTooLargeException);
  });
});

describe('LocalStorage', () => {
  it('refuses keys that escape the folder', async () => {
    const storage = new LocalStorage(dir, 'http://x/files');
    await expect(storage.put('../keluar.txt', Buffer.from('x'))).rejects.toThrow('Unsafe storage key');
    await expect(storage.deletePrefix('/etc')).rejects.toThrow('Unsafe storage key');
  });

  it('deletes everything under a prefix', async () => {
    const storage = new LocalStorage(dir, 'http://x/files');
    await storage.put('weddings/w1/assets/a.webp', Buffer.from('a'));
    await storage.put('weddings/w1/assets/b.webp', Buffer.from('b'));
    await storage.deletePrefix('weddings/w1/');
    await expect(stat(join(dir, 'weddings/w1'))).rejects.toThrow();
  });
});
