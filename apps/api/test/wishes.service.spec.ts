import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { designDocumentSchema, elementSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import { createWishSchema, WISH_LIMITS } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { WishRecord } from '../src/database/schema';
import { WishesService } from '../src/wishes/wishes.service';

const OWNER = randomUUID();
const WEDDING = randomUUID();

class FakeWishesRepository {
  rows: WishRecord[] = [];
  private clock = Date.parse('2026-12-01T00:00:00Z');
  async create(row: Omit<WishRecord, 'createdAt' | 'hidden'>) {
    const created: WishRecord = { ...row, hidden: false, createdAt: new Date((this.clock += 1000)) };
    this.rows.push(created);
    return created;
  }
  async listPublic(weddingId: string, before: Date | undefined, limit: number) {
    return this.rows
      .filter((r) => r.weddingId === weddingId && !r.hidden && (!before || r.createdAt < before))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
  async listAll(weddingId: string) {
    return this.rows.filter((r) => r.weddingId === weddingId).reverse();
  }
  async counts(weddingId: string) {
    const rows = this.rows.filter((r) => r.weddingId === weddingId);
    return {
      total: rows.length,
      hidden: rows.filter((r) => r.hidden).length,
      audio: rows.filter((r) => r.mediaKind === 'audio').length,
      video: rows.filter((r) => r.mediaKind === 'video').length,
    };
  }
  async findInWedding(weddingId: string, id: string) {
    return this.rows.find((r) => r.weddingId === weddingId && r.id === id);
  }
  async setHidden(id: string, hidden: boolean) {
    const row = this.rows.find((r) => r.id === id)!;
    row.hidden = hidden;
    return row;
  }
  async delete(id: string) {
    this.rows = this.rows.filter((r) => r.id !== id);
  }
}

function designWith(widget: Record<string, unknown> | null, hiddenSection = false) {
  const doc = designDocumentSchema.parse(SAMPLE_DESIGN);
  if (widget) {
    doc.sections[1]!.hidden = hiddenSection;
    doc.sections[1]!.elements.push(
      elementSchema.parse({
        id: 'wishes', type: 'widget', x: 0, y: 0, width: 900, height: 900, widget: { kind: 'wishes', ...widget },
      }),
    );
  }
  return doc;
}

function setup(widget: Record<string, unknown> | null = {}, options: { hiddenSection?: boolean; mediaAllowed?: boolean } = {}) {
  const repo = new FakeWishesRepository();
  const storage = {
    files: new Map<string, { body: Buffer; type: string }>(),
    async put(key: string, body: Buffer, type: string) {
      this.files.set(key, { body, type });
    },
    async delete(keys: string[]) {
      keys.forEach((k) => this.files.delete(k));
    },
    publicUrl: (key: string) => `http://cdn.test/${key}`,
  };
  const weddings = {
    getPublished: vi.fn(async (slug: string) => {
      if (slug !== 'rizky-aisyah') throw new NotFoundException('Undangan tidak ditemukan');
      return { weddingId: WEDDING, wedding: {} };
    }),
    assertOwned: vi.fn(async (id: string, owner: string) => {
      if (id !== WEDDING || owner !== OWNER) throw new NotFoundException('Undangan tidak ditemukan');
    }),
  };
  const designs = { findDocument: vi.fn(async () => designWith(widget, options.hiddenSection)) };
  const plans = { allows: vi.fn(async () => options.mediaAllowed ?? true) };
  return { repo, storage, service: new WishesService(repo as any, weddings as any, designs as any, storage as any, plans as any) };
}

const input = (over: Record<string, unknown>) => createWishSchema.parse({ guestName: 'Sindu', ...over });
const webm = (size = 4096) => ({ buffer: Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(size - 4)]), size });

describe('WishesService (guests)', () => {
  it('accepts a text wish and lists it', async () => {
    const { service } = setup();
    const wish = await service.create('rizky-aisyah', input({ message: '  Selamat menempuh hidup baru!  ' }));
    expect(wish).toMatchObject({ guestName: 'Sindu', message: 'Selamat menempuh hidup baru!', media: null });
    expect((await service.listPublic('rizky-aisyah')).wishes.map((w) => w.id)).toEqual([wish.id]);
  });

  it('needs a message or a recording', async () => {
    const { service } = setup();
    await expect(service.create('rizky-aisyah', input({ message: '' }))).rejects.toThrow('Tulis ucapan atau rekam');
  });

  it('rejects bots filling the honeypot', async () => {
    const { service, repo } = setup();
    await expect(service.create('rizky-aisyah', input({ message: 'hai', website: 'http://spam' }))).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.rows).toHaveLength(0);
  });

  it('only works on published invitations with a wishes widget that guests can see', async () => {
    await expect(setup().service.create('draft-or-unknown', input({ message: 'hai' }))).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup(null).service.create('rizky-aisyah', input({ message: 'hai' }))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(setup({}, { hiddenSection: true }).service.create('rizky-aisyah', input({ message: 'hai' }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('refuses voice/video wishes below the Premium plan', async () => {
    const { service, repo } = setup({}, { mediaAllowed: false });
    await expect(service.create('rizky-aisyah', input({ mediaKind: 'audio', durationMs: '12000' }), webm())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(repo.rows).toHaveLength(0);
  });

  it('stores a voice note recorded as WebM as audio', async () => {
    const { service, storage } = setup();
    const wish = await service.create('rizky-aisyah', input({ mediaKind: 'audio', durationMs: '12000' }), webm());
    expect(wish.media).toMatchObject({ kind: 'audio', mimeType: 'audio/webm', durationMs: 12000 });
    // .weba so static file servers send audio/webm (not video/webm).
    expect(wish.media!.url).toMatch(new RegExp(`/weddings/${WEDDING}/wishes/${wish.id}\\.weba$`));
    expect([...storage.files.values()][0]!.type).toBe('audio/webm');
  });

  it('stores a round video', async () => {
    const { service } = setup();
    const wish = await service.create('rizky-aisyah', input({ mediaKind: 'video', durationMs: 9000, message: 'Selamat!' }), webm(200_000));
    expect(wish.media).toMatchObject({ kind: 'video', mimeType: 'video/webm' });
    expect(wish.message).toBe('Selamat!');
  });

  it('respects the widget switches and limits', async () => {
    const noVideo = setup({ allowVideo: false });
    await expect(noVideo.service.create('rizky-aisyah', input({ mediaKind: 'video' }), webm())).rejects.toThrow('video tidak diaktifkan');

    const short = setup({ maxAudioSeconds: 10 });
    await expect(short.service.create('rizky-aisyah', input({ mediaKind: 'audio', durationMs: 15000 }), webm())).rejects.toThrow(
      'maksimal 10 detik',
    );
    const tooBig = 10 * WISH_LIMITS.audioBytesPerSecond + 64 * 1024 + 1;
    await expect(short.service.create('rizky-aisyah', input({ mediaKind: 'audio' }), webm(tooBig))).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
  });

  it('rejects missing or unrecognised recordings', async () => {
    const { service } = setup();
    await expect(service.create('rizky-aisyah', input({ mediaKind: 'audio' }))).rejects.toThrow('Rekaman tidak terkirim');
    const text = { buffer: Buffer.from('bukan rekaman sama sekali, hanya teks biasa'), size: 44 };
    await expect(service.create('rizky-aisyah', input({ mediaKind: 'audio' }), text)).rejects.toThrow('Format rekaman tidak dikenali');
    const mp3 = { buffer: Buffer.concat([Buffer.from('ID3\x04', 'latin1'), Buffer.alloc(100)]), size: 104 };
    await expect(service.create('rizky-aisyah', input({ mediaKind: 'video' }), mp3)).rejects.toThrow('Format rekaman tidak dikenali');
  });

  it('pages newest first', async () => {
    const { service } = setup();
    const ids: string[] = [];
    for (let i = 0; i < WISH_LIMITS.pageSize + 3; i++) ids.push((await service.create('rizky-aisyah', input({ message: `#${i}` }))).id);
    const first = await service.listPublic('rizky-aisyah');
    expect(first.wishes).toHaveLength(WISH_LIMITS.pageSize);
    expect(first.wishes[0]!.id).toBe(ids.at(-1));
    const second = await service.listPublic('rizky-aisyah', first.nextBefore!);
    expect(second.wishes.map((w) => w.id)).toEqual(ids.slice(0, 3).reverse());
    expect(second.nextBefore).toBeNull();
  });
});

describe('WishesService (owner)', () => {
  it('hides a wish from guests and deletes it with its recording', async () => {
    const { service, storage } = setup();
    const text = await service.create('rizky-aisyah', input({ message: 'spam' }));
    const vn = await service.create('rizky-aisyah', input({ mediaKind: 'audio' }), webm());

    const hidden = await service.setHidden(WEDDING, OWNER, text.id, true);
    expect(hidden.hidden).toBe(true);
    expect((await service.listPublic('rizky-aisyah')).wishes.map((w) => w.id)).toEqual([vn.id]);
    const owner = await service.listForOwner(WEDDING, OWNER);
    expect(owner.counts).toEqual({ total: 2, hidden: 1, audio: 1, video: 0 });

    await service.remove(WEDDING, OWNER, vn.id);
    expect(storage.files.size).toBe(0);
    await expect(service.remove(WEDDING, OWNER, vn.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.listForOwner(WEDDING, randomUUID())).rejects.toBeInstanceOf(NotFoundException);
  });
});
