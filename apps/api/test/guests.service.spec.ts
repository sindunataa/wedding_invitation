import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CHECKIN_CODE, GUEST_LIMITS, guestInputSchema, rsvpInputSchema } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { GuestRecord, RsvpRecord } from '../src/database/schema';
import { generateCheckinCode, generateGuestToken, GUEST_TOKEN } from '../src/guests/guest-token';
import type { NewGuest } from '../src/guests/guests.repository';
import { GuestsService } from '../src/guests/guests.service';

const OWNER = randomUUID();
const WEDDING = randomUUID();
const OTHER_WEDDING = randomUUID();

class FakeGuestsRepository {
  guests: GuestRecord[] = [];
  rsvps = new Map<string, RsvpRecord>();
  private with(g: GuestRecord) {
    return { ...g, rsvp: this.rsvps.get(g.id) ?? null, checkin: null };
  }
  async listByWedding(weddingId: string) {
    return this.guests.filter((g) => g.weddingId === weddingId).map((g) => this.with(g));
  }
  async count(weddingId: string) {
    return this.guests.filter((g) => g.weddingId === weddingId).length;
  }
  async stats(weddingId: string) {
    const list = await this.listByWedding(weddingId);
    const by = (s: string) => list.filter((g) => g.rsvp?.status === s);
    const s = {
      guests: list.length,
      invitedPax: list.reduce((n, g) => n + g.maxPax, 0),
      opened: list.filter((g) => g.openedAt).length,
      attending: by('attending').length,
      attendingPax: by('attending').reduce((n, g) => n + g.rsvp!.pax, 0),
      notAttending: by('not_attending').length,
      maybe: by('maybe').length,
    };
    return { ...s, pending: s.guests - s.attending - s.notAttending - s.maybe };
  }
  async createMany(rows: NewGuest[]) {
    const now = new Date();
    const created = rows.map((r) => ({ ...r, id: randomUUID(), openedAt: null, openCount: 0, createdAt: now, updatedAt: now }));
    this.guests.push(...created);
    return created;
  }
  async findInWedding(weddingId: string, id: string) {
    const g = this.guests.find((x) => x.weddingId === weddingId && x.id === id);
    return g && this.with(g);
  }
  async findByToken(token: string) {
    const g = this.guests.find((x) => x.token === token);
    return g && this.with(g);
  }
  async update(id: string, data: Partial<GuestRecord>) {
    Object.assign(this.guests.find((g) => g.id === id)!, data);
  }
  async delete(id: string) {
    this.guests = this.guests.filter((g) => g.id !== id);
    this.rsvps.delete(id);
  }
  async markOpened(id: string) {
    const g = this.guests.find((x) => x.id === id)!;
    g.openCount += 1;
    g.openedAt ??= new Date();
  }
  async upsertRsvp(guestId: string, data: Pick<RsvpRecord, 'status' | 'pax' | 'note'>) {
    const now = new Date();
    const row = { guestId, ...data, createdAt: this.rsvps.get(guestId)?.createdAt ?? now, updatedAt: now };
    this.rsvps.set(guestId, row);
    return row;
  }
}

function setup(rsvpWidget: { allowMaybe?: boolean; askPax?: boolean } | null = {}) {
  const repo = new FakeGuestsRepository();
  const weddings = {
    assertOwned: vi.fn(async (id: string, owner: string) => {
      if (id !== WEDDING || owner !== OWNER) throw new NotFoundException('Undangan tidak ditemukan');
    }),
    getPublished: vi.fn(async (slug: string) => {
      if (slug === 'rizky-aisyah') return { weddingId: WEDDING };
      if (slug === 'lain') return { weddingId: OTHER_WEDDING };
      throw new NotFoundException('Undangan tidak ditemukan');
    }),
  };
  const designs = {
    findVisibleWidget: vi.fn(async () => (rsvpWidget ? { kind: 'rsvp', allowMaybe: true, askPax: true, ...rsvpWidget } : undefined)),
  };
  return { repo, service: new GuestsService(repo as any, weddings as any, designs as any) };
}

const guest = (over: Record<string, unknown> = {}) => guestInputSchema.parse({ name: 'Budi', ...over });
const answer = (over: Record<string, unknown>) => rsvpInputSchema.parse(over);

describe('guest tokens', () => {
  it('are 10 base62 characters and differ', () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateGuestToken));
    expect(tokens.size).toBe(1000);
    for (const t of tokens) expect(t).toMatch(GUEST_TOKEN);
    const codes = new Set(Array.from({ length: 1000 }, generateCheckinCode));
    expect(codes.size).toBe(1000);
    for (const c of codes) expect(c).toMatch(/^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{12}$/);
  });
});

describe('GuestsService (couple)', () => {
  it('adds guests with personal tokens and lists them with stats', async () => {
    const { service } = setup();
    const created = await service.create(WEDDING, OWNER, [guest({ maxPax: 3 }), guest({ name: 'Citra', phone: '0812 3456' })]);
    expect(created.map((g) => g.name)).toEqual(['Budi', 'Citra']);
    expect(created[0]!.token).toMatch(GUEST_TOKEN);
    expect(created[0]!.token).not.toBe(created[1]!.token);
    expect(created[0]!.checkinCode).toMatch(CHECKIN_CODE);
    expect(created[0]!.checkinCode).not.toBe(created[1]!.checkinCode);
    expect(created[0]!.checkedInAt).toBeNull();
    const list = await service.list(WEDDING, OWNER);
    expect(list.stats).toMatchObject({ guests: 2, invitedPax: 5, opened: 0, pending: 2 });
  });

  it('enforces the guest limit', async () => {
    const { service, repo } = setup();
    repo.guests = Array.from({ length: GUEST_LIMITS.maxGuests - 1 }, (_, i) => ({
      id: randomUUID(), weddingId: WEDDING, name: `T${i}`, phone: null, groupName: null, maxPax: 1,
      token: `tok${String(i).padStart(7, '0')}`, checkinCode: `CODE${String(i).padStart(8, '0')}`, openedAt: null, openCount: 0, createdAt: new Date(), updatedAt: new Date(),
    }));
    await expect(service.create(WEDDING, OWNER, [guest(), guest()])).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(service.create(WEDDING, OWNER, [guest()])).resolves.toHaveLength(1);
  });

  it("is limited to the couple's own wedding", async () => {
    const { service } = setup();
    await expect(service.list(WEDDING, randomUUID())).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(WEDDING, OWNER, randomUUID())).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates a guest but not below the seats already confirmed', async () => {
    const { service } = setup();
    const [g] = await service.create(WEDDING, OWNER, [guest({ maxPax: 4 })]);
    await service.answer('rizky-aisyah', g!.token, answer({ status: 'attending', pax: 3 }));
    await expect(service.update(WEDDING, OWNER, g!.id, guest({ maxPax: 2 }))).rejects.toBeInstanceOf(BadRequestException);
    const updated = await service.update(WEDDING, OWNER, g!.id, guest({ name: 'Budi S.', maxPax: 3, groupName: 'Kantor' }));
    expect(updated).toMatchObject({ name: 'Budi S.', maxPax: 3, groupName: 'Kantor', rsvp: { status: 'attending', pax: 3 } });
  });
});

describe('GuestsService (personal link)', () => {
  it('shows the guest behind a valid link only on that wedding', async () => {
    const { service } = setup();
    const [g] = await service.create(WEDDING, OWNER, [guest({ groupName: 'Keluarga' })]);
    expect(await service.getPublic('rizky-aisyah', g!.token)).toEqual({ name: 'Budi', groupName: 'Keluarga', maxPax: 2, rsvp: null, checkinCode: g!.checkinCode });
    await expect(service.getPublic('lain', g!.token)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.getPublic('rizky-aisyah', 'AAAAAAAAAA')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.getPublic('rizky-aisyah', "x' or 1=1")).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.getPublic('draf', g!.token)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('counts opens and keeps the first time', async () => {
    const { service, repo } = setup();
    const [g] = await service.create(WEDDING, OWNER, [guest()]);
    await service.markOpened('rizky-aisyah', g!.token);
    const first = repo.guests[0]!.openedAt;
    await service.markOpened('rizky-aisyah', g!.token);
    expect(repo.guests[0]!.openCount).toBe(2);
    expect(repo.guests[0]!.openedAt).toBe(first);
    expect((await service.list(WEDDING, OWNER)).stats.opened).toBe(1);
  });

  it('records and replaces the RSVP, within the seat quota', async () => {
    const { service } = setup();
    const [g] = await service.create(WEDDING, OWNER, [guest({ maxPax: 2 })]);
    await expect(service.answer('rizky-aisyah', g!.token, answer({ status: 'attending', pax: 3 }))).rejects.toThrow('maksimal 2 orang');
    expect(await service.answer('rizky-aisyah', g!.token, answer({ status: 'attending', pax: 2, note: 'Datang berdua' }))).toMatchObject({
      status: 'attending',
      pax: 2,
      note: 'Datang berdua',
    });
    expect(await service.answer('rizky-aisyah', g!.token, answer({ status: 'not_attending', pax: 2 }))).toMatchObject({
      status: 'not_attending',
      pax: 0,
    });
    const stats = (await service.list(WEDDING, OWNER)).stats;
    expect(stats).toMatchObject({ attending: 0, notAttending: 1, pending: 0 });
    expect((await service.getPublic('rizky-aisyah', g!.token)).rsvp?.status).toBe('not_attending');
  });

  it('follows the RSVP widget settings', async () => {
    const none = setup(null);
    const [a] = await none.service.create(WEDDING, OWNER, [guest()]);
    await expect(none.service.answer('rizky-aisyah', a!.token, answer({ status: 'attending' }))).rejects.toBeInstanceOf(ForbiddenException);

    const noMaybe = setup({ allowMaybe: false });
    const [b] = await noMaybe.service.create(WEDDING, OWNER, [guest()]);
    await expect(noMaybe.service.answer('rizky-aisyah', b!.token, answer({ status: 'maybe' }))).rejects.toBeInstanceOf(BadRequestException);

    // Without the "how many" question, an acceptance counts every seat of the invitation.
    const noPax = setup({ askPax: false });
    const [c] = await noPax.service.create(WEDDING, OWNER, [guest({ maxPax: 4 })]);
    expect((await noPax.service.answer('rizky-aisyah', c!.token, answer({ status: 'attending', pax: 1 }))).pax).toBe(4);
  });
});
