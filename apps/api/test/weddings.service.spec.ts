import {
  ConflictException,
  ForbiddenException,
  type HttpException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { CoupleInput, EventInput, WeddingStatus } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type {
  WeddingCoupleRecord,
  WeddingEventRecord,
  WeddingRecord,
} from '../src/database/schema';
import { MAX_WEDDINGS_PER_USER, WeddingsService } from '../src/weddings/weddings.service';

/** In-memory stand-in with the same surface as WeddingsRepository. */
class FakeWeddingsRepository {
  weddings = new Map<string, WeddingRecord>();
  couples: WeddingCoupleRecord[] = [];
  events: WeddingEventRecord[] = [];

  async listByOwner(ownerId: string) {
    return [...this.weddings.values()]
      .filter((w) => w.ownerId === ownerId)
      .map((w) => ({
        ...w,
        firstEventDate:
          this.events
            .filter((e) => e.weddingId === w.id)
            .map((e) => e.date)
            .sort()[0] ?? null,
      }));
  }
  async countByOwner(ownerId: string) {
    return [...this.weddings.values()].filter((w) => w.ownerId === ownerId).length;
  }
  async findById(id: string) {
    const wedding = this.weddings.get(id);
    return wedding && this.aggregate(wedding);
  }
  async findBySlug(slug: string) {
    const wedding = [...this.weddings.values()].find((w) => w.slug === slug);
    return wedding && this.aggregate(wedding);
  }
  async slugTaken(slug: string, exceptId?: string) {
    return [...this.weddings.values()].some((w) => w.slug === slug && w.id !== exceptId);
  }
  async create(data: { ownerId: string; slug: string; title: string; groomNickname: string; brideNickname: string }) {
    if (await this.slugTaken(data.slug)) return undefined;
    const now = new Date();
    const wedding: WeddingRecord = {
      id: randomUUID(),
      ownerId: data.ownerId,
      slug: data.slug,
      title: data.title,
      status: 'draft',
      timezone: 'Asia/Jakarta',
      publishedAt: null,
      plan: null,
      keepForever: false,
      extraYears: 0,
      identityCorrectionsLeft: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.weddings.set(wedding.id, wedding);
    for (const [role, nickname] of [['groom', data.groomNickname], ['bride', data.brideNickname]] as const) {
      this.couples.push({
        weddingId: wedding.id,
        role,
        nickname,
        fullName: null,
        fatherName: null,
        motherName: null,
        childOrder: null,
        instagram: null,
        updatedAt: now,
      });
    }
    return wedding;
  }
  async updateBasic(id: string, data: { title: string; slug: string; timezone: string }) {
    if (await this.slugTaken(data.slug, id)) return false;
    Object.assign(this.weddings.get(id)!, data);
    return true;
  }
  async replaceCouple(id: string, couple: CoupleInput) {
    this.couples = this.couples.filter((c) => c.weddingId !== id);
    for (const role of ['groom', 'bride'] as const) {
      this.couples.push({ weddingId: id, role, ...couple[role], updatedAt: new Date() });
    }
  }
  async replaceEvents(id: string, events: EventInput[]) {
    this.events = this.events.filter((e) => e.weddingId !== id);
    events.forEach((e, sortOrder) =>
      this.events.push({ ...e, id: randomUUID(), weddingId: id, sortOrder, createdAt: new Date() }),
    );
  }
  async setStatus(id: string, status: WeddingStatus, publishedAt: Date | null) {
    Object.assign(this.weddings.get(id)!, { status, publishedAt });
  }
  async delete(id: string) {
    this.weddings.delete(id);
  }
  private aggregate(wedding: WeddingRecord) {
    return {
      wedding,
      couple: this.couples.filter((c) => c.weddingId === wedding.id),
      events: this.events
        .filter((e) => e.weddingId === wedding.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    };
  }
}

const OWNER = randomUUID();
const STRANGER = randomUUID();

function setup() {
  const repo = new FakeWeddingsRepository();
  const storage = { deletePrefix: vi.fn(async () => undefined) };
  const plans = { assertDesignFits: vi.fn(async (_id: string, _plan: string) => undefined) };
  return { repo, storage, plans, service: new WeddingsService(repo as any, storage as any, plans as any) };
}

const create = (service: WeddingsService, slug = 'rizky-aisyah', owner = OWNER) =>
  service.create(owner, { groomNickname: 'Rizky', brideNickname: 'Aisyah', slug });

const person = (nickname: string, fullName: string | null) => ({
  fullName,
  nickname,
  fatherName: null,
  motherName: null,
  childOrder: null,
  instagram: null,
});

const akad: EventInput = {
  kind: 'akad',
  name: 'Akad Nikah',
  date: '2026-12-12',
  startTime: '08:00',
  endTime: null,
  venueName: 'Masjid Agung',
  address: null,
  mapsUrl: null,
};

async function readyToPublish(service: WeddingsService, repo: FakeWeddingsRepository, paid = true) {
  const w = await create(service);
  await service.updateCouple(w.id, OWNER, {
    groom: person('Rizky', 'Rizky Pratama'),
    bride: person('Aisyah', 'Aisyah Putri'),
  });
  await service.replaceEvents(w.id, OWNER, { events: [akad] });
  if (paid) repo.weddings.get(w.id)!.plan = 'basic';
  return w;
}

describe('WeddingsService', () => {
  it('creates a draft with a title from the nicknames', async () => {
    const { service } = setup();
    const w = await create(service);
    expect(w).toMatchObject({
      slug: 'rizky-aisyah',
      title: 'Rizky & Aisyah',
      status: 'draft',
      timezone: 'Asia/Jakarta',
      publishedAt: null,
      events: [],
    });
    expect(w.couple.groom.nickname).toBe('Rizky');
    expect(w.couple.bride.nickname).toBe('Aisyah');
  });

  it('refuses a slug that is already taken', async () => {
    const { service } = setup();
    await create(service);
    await expect(create(service, 'rizky-aisyah', STRANGER)).rejects.toBeInstanceOf(ConflictException);
  });

  it('enforces the per-user limit', async () => {
    const { service } = setup();
    for (let i = 0; i < MAX_WEDDINGS_PER_USER; i++) await create(service, `wedding-${i}`);
    await expect(create(service, 'satu-lagi')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("hides other people's weddings as not found", async () => {
    const { service } = setup();
    const w = await create(service);
    await expect(service.get(w.id, STRANGER)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(w.id, STRANGER)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.get(randomUUID(), OWNER)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists only the owner weddings with their first event date', async () => {
    const { service } = setup();
    const w = await create(service);
    await service.replaceEvents(w.id, OWNER, {
      events: [{ ...akad, date: '2026-12-13' }, { ...akad, date: '2026-12-12' }],
    });
    await create(service, 'orang-lain', STRANGER);
    const list = await service.list(OWNER);
    expect(list.map((x) => [x.slug, x.firstEventDate])).toEqual([['rizky-aisyah', '2026-12-12']]);
  });

  it('updates title, slug and time zone, keeping its own slug allowed', async () => {
    const { service } = setup();
    const w = await create(service);
    await create(service, 'dipakai', STRANGER);

    const same = await service.update(w.id, OWNER, { title: 'Baru', slug: 'rizky-aisyah', timezone: 'Asia/Makassar' });
    expect(same).toMatchObject({ title: 'Baru', timezone: 'Asia/Makassar' });
    await expect(
      service.update(w.id, OWNER, { title: 'Baru', slug: 'dipakai', timezone: 'Asia/Jakarta' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('keeps events in the given order', async () => {
    const { service } = setup();
    const w = await create(service);
    const result = await service.replaceEvents(w.id, OWNER, {
      events: [akad, { ...akad, kind: 'resepsi', name: 'Resepsi', startTime: '11:00', endTime: '14:00' }],
    });
    expect(result.events.map((e) => [e.name, e.startTime, e.endTime])).toEqual([
      ['Akad Nikah', '08:00', null],
      ['Resepsi', '11:00', '14:00'],
    ]);
  });

  describe('publish', () => {
    it('refuses an incomplete wedding and lists what is missing', async () => {
      const { service } = setup();
      const w = await create(service);
      const err = await service.publish(w.id, OWNER).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(UnprocessableEntityException);
      expect((err as UnprocessableEntityException).getResponse()).toMatchObject({
        errors: [
          { path: 'publish', message: 'Nama lengkap mempelai pria belum diisi' },
          { path: 'publish', message: 'Nama lengkap mempelai wanita belum diisi' },
          { path: 'publish', message: 'Belum ada acara' },
        ],
      });
    });

    it('needs a paid plan', async () => {
      const { service, repo } = setup();
      const w = await readyToPublish(service, repo, false);
      const err = await service.publish(w.id, OWNER).catch((e: unknown) => e);
      expect((err as HttpException).getStatus()).toBe(402);
      expect((err as HttpException).getResponse()).toMatchObject({ message: 'Pilih paket dulu sebelum mempublikasikan undangan' });
    });

    it('checks the design against the paid plan', async () => {
      const { service, repo, plans } = setup();
      const w = await readyToPublish(service, repo);
      plans.assertDesignFits.mockRejectedValueOnce(new Error('over the plan'));
      await expect(service.publish(w.id, OWNER)).rejects.toThrow('over the plan');
      expect(plans.assertDesignFits).toHaveBeenCalledWith(w.id, 'basic');
      expect(repo.weddings.get(w.id)!.status).toBe('draft');
    });

    it('publishes, is visible publicly, and unpublishes', async () => {
      const { service, repo } = setup();
      const w = await readyToPublish(service, repo);

      await expect(service.getPublished('rizky-aisyah')).rejects.toBeInstanceOf(NotFoundException);

      const published = await service.publish(w.id, OWNER);
      expect(published.status).toBe('published');
      expect(published.publishedAt).not.toBeNull();

      const { weddingId, wedding: pub } = await service.getPublished('rizky-aisyah');
      expect(weddingId).toBe(w.id);
      expect(pub).toMatchObject({ slug: 'rizky-aisyah', title: 'Rizky & Aisyah' });
      expect(pub.events[0]).not.toHaveProperty('id');
      expect(pub).not.toHaveProperty('ownerId');

      const draft = await service.unpublish(w.id, OWNER);
      expect(draft).toMatchObject({ status: 'draft', publishedAt: null });
      await expect(service.getPublished('rizky-aisyah')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('keeps the first publish date when published again', async () => {
      const { service, repo } = setup();
      const w = await readyToPublish(service, repo);
      const first = await service.publish(w.id, OWNER);
      const again = await service.publish(w.id, OWNER);
      expect(again.publishedAt).toBe(first.publishedAt);
    });

    it('refuses edits that would empty a published wedding', async () => {
      const { service, repo } = setup();
      const w = await readyToPublish(service, repo);
      await service.publish(w.id, OWNER);
      await expect(service.replaceEvents(w.id, OWNER, { events: [] })).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      await expect(
        service.updateCouple(w.id, OWNER, { groom: person('Rizky', null), bride: person('Aisyah', 'Aisyah') }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      // Allowed while still complete.
      await expect(service.replaceEvents(w.id, OWNER, { events: [akad, akad] })).resolves.toBeDefined();
    });
  });

  describe('checkSlug', () => {
    it('reports invalid, reserved, taken and free addresses', async () => {
      const { service } = setup();
      const w = await create(service);
      expect(await service.checkSlug('a')).toMatchObject({ available: false, reason: 'Alamat minimal 3 karakter' });
      expect(await service.checkSlug('login')).toMatchObject({ available: false, reason: 'Alamat ini tidak bisa dipakai' });
      expect(await service.checkSlug('Rizky-Aisyah')).toEqual({
        slug: 'rizky-aisyah',
        available: false,
        reason: 'Alamat ini sudah dipakai undangan lain',
      });
      expect(await service.checkSlug('rizky-aisyah', w.id)).toEqual({ slug: 'rizky-aisyah', available: true });
      expect(await service.checkSlug('dimas-ayu')).toEqual({ slug: 'dimas-ayu', available: true });
    });
  });

  it('deletes, including its uploaded files', async () => {
    const { service, storage } = setup();
    const w = await create(service);
    await service.remove(w.id, OWNER);
    expect(storage.deletePrefix).toHaveBeenCalledWith(`weddings/${w.id}/`);
    await expect(service.get(w.id, OWNER)).rejects.toBeInstanceOf(NotFoundException);
  });
});
