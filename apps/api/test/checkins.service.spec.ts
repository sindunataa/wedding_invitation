import { NotFoundException, UnauthorizedException, UnprocessableEntityException } from '@nestjs/common';
import { checkinInputSchema, type PublicWeddingInfo, USHER_TOKEN, walkInInputSchema } from '@wedding/types';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { CheckinEvents, type WeddingCheckinEvent } from '../src/checkins/checkin-events';
import { accessExpiry, CheckinsService, scanTime } from '../src/checkins/checkins.service';
import { parseCookies } from '../src/checkins/live.gateway';
import type { CheckinSettingsRecord, GuestCheckinRecord, GuestRecord, RsvpRecord, UsherAccessRecord } from '../src/database/schema';

const OWNER = randomUUID();
const WEDDING = randomUUID();
const OTHER = randomUUID();
const NOW = new Date('2027-07-10T03:00:00Z');

const INFO: PublicWeddingInfo = {
  slug: 'dimas-ayu',
  title: 'Dimas & Ayu',
  timezone: 'Asia/Jakarta',
  couple: {
    groom: { fullName: 'Dimas Prasetyo', nickname: 'Dimas', fatherName: null, motherName: null, childOrder: null, instagram: null },
    bride: { fullName: 'Ayu Lestari', nickname: 'Ayu', fatherName: null, motherName: null, childOrder: null, instagram: null },
  },
  events: [
    { kind: 'akad', name: 'Akad', date: '2027-07-10', startTime: '08:00', endTime: null, venueName: 'Masjid', address: null, mapsUrl: null, sortOrder: 0 },
    { kind: 'resepsi', name: 'Resepsi', date: '2027-07-11', startTime: '11:00', endTime: null, venueName: 'Gedung', address: null, mapsUrl: null, sortOrder: 1 },
  ],
} as unknown as PublicWeddingInfo;

class FakeRepo {
  guests: GuestRecord[] = [];
  rsvps = new Map<string, RsvpRecord>();
  checkins = new Map<string, GuestCheckinRecord>();
  accesses: UsherAccessRecord[] = [];
  sessions = new Map<string, { usherAccessId: string; expiresAt: Date }>();
  settings = new Map<string, CheckinSettingsRecord>();

  private full(g: GuestRecord) {
    return { ...g, rsvp: this.rsvps.get(g.id) ?? null, checkin: this.checkins.get(g.id) ?? null };
  }
  async createAccess(data: Pick<UsherAccessRecord, 'weddingId' | 'label' | 'tokenHash' | 'pinHash' | 'expiresAt'>) {
    const row = { ...data, id: randomUUID(), revokedAt: null, lastUsedAt: null, createdAt: NOW };
    this.accesses.push(row);
    return row;
  }
  async listAccesses(weddingId: string) {
    return this.accesses.filter((a) => a.weddingId === weddingId);
  }
  async findAccessInWedding(weddingId: string, id: string) {
    return this.accesses.find((a) => a.weddingId === weddingId && a.id === id);
  }
  async findAccessByTokenHash(hash: string) {
    return this.accesses.find((a) => a.tokenHash === hash);
  }
  async revokeAccess(id: string, at: Date) {
    this.accesses.find((a) => a.id === id)!.revokedAt = at;
    for (const [k, s] of this.sessions) if (s.usherAccessId === id) this.sessions.delete(k);
  }
  async touchAccess(id: string, at: Date) {
    this.accesses.find((a) => a.id === id)!.lastUsedAt = at;
  }
  async createSession(data: { id: string; usherAccessId: string; expiresAt: Date }) {
    this.sessions.set(data.id, data);
  }
  async findActiveSession(id: string, now: Date) {
    const s = this.sessions.get(id);
    const a = s && this.accesses.find((x) => x.id === s.usherAccessId);
    return a && s!.expiresAt > now && a.expiresAt > now && !a.revokedAt ? a : undefined;
  }
  async deleteSession(id: string) {
    this.sessions.delete(id);
  }
  async findGuestByCode(code: string) {
    const g = this.guests.find((x) => x.checkinCode === code);
    return g && this.full(g);
  }
  async findGuestInWedding(weddingId: string, id: string) {
    const g = this.guests.find((x) => x.weddingId === weddingId && x.id === id);
    return g && this.full(g);
  }
  async searchGuests(weddingId: string, q: string) {
    return this.guests.filter((g) => g.weddingId === weddingId && g.name.toLowerCase().includes(q.toLowerCase())).map((g) => this.full(g));
  }
  async countGuests(weddingId: string) {
    return this.guests.filter((g) => g.weddingId === weddingId).length;
  }
  async insertCheckin(data: Pick<GuestCheckinRecord, 'guestId' | 'weddingId' | 'pax' | 'method' | 'checkedInAt'> & Partial<GuestCheckinRecord>) {
    if (this.checkins.has(data.guestId)) return false;
    if (data.clientRef && [...this.checkins.values()].some((c) => c.clientRef === data.clientRef)) return false;
    this.checkins.set(data.guestId, {
      usherAccessId: null, checkedInBy: null, note: null, souvenirQty: 0, angpaoQty: 0, giftNote: null, clientRef: null,
      createdAt: NOW, updatedAt: NOW, ...data,
    } as GuestCheckinRecord);
    return true;
  }
  async findGuestIdByClientRef(ref: string) {
    const c = [...this.checkins.values()].find((x) => x.clientRef === ref);
    return c && { guestId: c.guestId, weddingId: c.weddingId };
  }
  async findSettings(weddingId: string) {
    return this.settings.get(weddingId);
  }
  async saveSettings(weddingId: string, patch: Partial<CheckinSettingsRecord>) {
    const row = {
      weddingId, souvenirEnabled: false, souvenirAuto: true, souvenirStock: null, angpaoEnabled: false, welcomeText: null,
      screenTokenHash: null, updatedAt: NOW, ...this.settings.get(weddingId), ...patch,
    };
    this.settings.set(weddingId, row);
    return row;
  }
  async findSettingsByScreenHash(hash: string) {
    return [...this.settings.values()].find((s) => s.screenTokenHash === hash);
  }
  async roster(weddingId: string) {
    return this.guests
      .filter((g) => g.weddingId === weddingId)
      .map((g) => ({ id: g.id, name: g.name, groupName: g.groupName, maxPax: g.maxPax, checkinCode: g.checkinCode, rsvpStatus: this.rsvps.get(g.id)?.status ?? null, rsvpPax: this.rsvps.get(g.id)?.pax ?? null, checkedIn: this.checkins.has(g.id) }));
  }
  async recentArrivals(weddingId: string, limit: number) {
    return [...this.checkins.values()]
      .filter((c) => c.weddingId === weddingId)
      .slice(-limit)
      .reverse()
      .map((c) => { const g = this.guests.find((x) => x.id === c.guestId)!; return { guestName: g.name, groupName: g.groupName, pax: c.pax, checkedInAt: c.checkedInAt }; });
  }
  async createWalkIn(guest: Omit<GuestRecord, 'id' | 'phone' | 'openedAt' | 'openCount' | 'createdAt' | 'updatedAt'>, checkin: Omit<GuestCheckinRecord, 'guestId' | 'weddingId' | 'createdAt' | 'updatedAt' | 'note' | 'usherAccessId' | 'checkedInBy'> & Partial<GuestCheckinRecord>) {
    const created = { ...guest, id: randomUUID(), phone: null, openedAt: null, openCount: 0, createdAt: NOW, updatedAt: NOW };
    this.guests.push(created);
    await this.insertCheckin({ ...checkin, guestId: created.id, weddingId: guest.weddingId });
    return created;
  }
  async updateCheckin(guestId: string, patch: Partial<GuestCheckinRecord>) {
    Object.assign(this.checkins.get(guestId)!, patch);
  }
  async deleteCheckin(guestId: string) {
    this.checkins.delete(guestId);
  }
  private row(c: GuestCheckinRecord) {
    const g = this.guests.find((x) => x.id === c.guestId)!;
    const r = this.rsvps.get(g.id);
    return { ...c, guest: { name: g.name, groupName: g.groupName, maxPax: g.maxPax }, rsvp: r ? { status: r.status, pax: r.pax } : null, usherLabel: this.accesses.find((a) => a.id === c.usherAccessId)?.label ?? null };
  }
  async listCheckins(weddingId: string) {
    return [...this.checkins.values()].filter((c) => c.weddingId === weddingId).map((c) => this.row(c));
  }
  async findCheckin(weddingId: string, guestId: string) {
    const c = this.checkins.get(guestId);
    return c && c.weddingId === weddingId ? this.row(c) : undefined;
  }
  async summary(weddingId: string) {
    const list = [...this.checkins.values()].filter((c) => c.weddingId === weddingId);
    return {
      guests: await this.countGuests(weddingId),
      invitedPax: 0,
      rsvpAttending: 0,
      rsvpAttendingPax: 0,
      checkedIn: list.length,
      checkedInPax: list.reduce((n, c) => n + c.pax, 0),
      walkIns: list.filter((c) => c.method === 'walk_in').length,
      souvenirGiven: list.reduce((n, c) => n + c.souvenirQty, 0),
      angpao: list.reduce((n, c) => n + c.angpaoQty, 0),
      gifts: list.filter((c) => c.giftNote).length,
    };
  }
}

function setup() {
  const repo = new FakeRepo();
  const weddings = {
    async assertOwned(id: string, owner: string) {
      if (id !== WEDDING || owner !== OWNER) throw new NotFoundException();
    },
    async getInfoById() {
      return INFO;
    },
  };
  const passwords = {
    hash: async (p: string) => `h:${p}`,
    verify: async (h: string, p: string) => h === `h:${p}`,
    verifyDummy: async () => false as const,
  };
  const events = new CheckinEvents();
  const published: WeddingCheckinEvent[] = [];
  const revoked: string[] = [];
  events.checkins$.subscribe((e) => published.push(e));
  events.revoked$.subscribe((id) => revoked.push(id));
  const designs = { findDocument: async () => ({ theme: { colors: { primary: '#111111' }, fonts: { heading: 'Fraunces' } } }) };
  const plans = {
    checkin: true,
    assertFeature: vi.fn(async () => {
      if (!plans.checkin) throw new Error('Buku tamu digital (check-in) tersedia mulai paket Eksklusif.');
    }),
  };
  const service = new CheckinsService(repo as never, weddings as never, passwords as never, events, designs as never, plans as never);
  const addGuest = (name: string, extra: Partial<GuestRecord> = {}) => {
    const g: GuestRecord = {
      id: randomUUID(), weddingId: WEDDING, name, phone: null, groupName: null, maxPax: 2, token: randomUUID().slice(0, 10),
      checkinCode: `C${String(repo.guests.length).padStart(11, '0')}`, openedAt: null, openCount: 0, createdAt: NOW, updatedAt: NOW, ...extra,
    };
    repo.guests.push(g);
    return g;
  };
  return { repo, service, addGuest, published, revoked, plans };
}

const input = (v: unknown) => checkinInputSchema.parse(v);

describe('usher links', () => {
  it('creates a link with a one-time token and 6-digit PIN, valid until the day after the last event', async () => {
    const { service, repo } = setup();
    const res = await service.createAccess(WEDDING, OWNER, { label: 'Meja 1' }, NOW);
    expect(res.token).toMatch(USHER_TOKEN);
    expect(res.pin).toMatch(/^\d{6}$/);
    expect(res.access.active).toBe(true);
    expect(res.access.expiresAt).toBe('2027-07-12T16:59:59.000Z'); // 12 Jul 23:59:59 WIB
    expect(repo.accesses[0]!.tokenHash).not.toBe(res.token);
    expect(repo.accesses[0]!.pinHash).toBe(`h:${res.pin}`);
  });

  it('refuses another owner and past dates', async () => {
    const { service } = setup();
    await expect(service.createAccess(WEDDING, randomUUID(), { label: 'x' }, NOW)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.createAccess(WEDDING, OWNER, { label: 'x', validUntil: '2027-07-01' }, NOW)).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('logs in with link + PIN, rejects a wrong PIN, and stops after revoking', async () => {
    const { service } = setup();
    const { token, pin, access } = await service.createAccess(WEDDING, OWNER, { label: 'Meja 1' }, NOW);
    const wrong = pin === '000000' ? '111111' : '000000';
    await expect(service.login({ token, pin: wrong }, {}, NOW)).rejects.toBeInstanceOf(UnauthorizedException);
    const session = await service.login({ token, pin }, {}, NOW);
    expect(session.me.wedding).toEqual({ title: 'Dimas & Ayu', slug: 'dimas-ayu', groom: 'Dimas', bride: 'Ayu' });
    expect(await service.validateSession(session.token, NOW)).not.toBeNull();
    await service.revokeAccess(WEDDING, OWNER, access.id, NOW);
    expect(await service.validateSession(session.token, NOW)).toBeNull();
    await expect(service.login({ token, pin }, {}, NOW)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('expires sessions with the link', async () => {
    const { service } = setup();
    const { token, pin } = await service.createAccess(WEDDING, OWNER, { label: 'Meja 1', validUntil: '2027-07-10' }, NOW);
    const session = await service.login({ token, pin }, {}, NOW);
    expect(await service.validateSession(session.token, new Date('2027-07-10T18:00:00Z'))).toBeNull();
  });
});

describe('check-in', () => {
  async function usher() {
    const s = setup();
    const { token, pin } = await s.service.createAccess(WEDDING, OWNER, { label: 'Meja 1' }, NOW);
    const access = (await s.service.validateSession((await s.service.login({ token, pin }, {}, NOW)).token, NOW))!;
    return { ...s, actor: { kind: 'usher' as const, access } };
  }

  it('checks a guest in by QR (URL or bare code) with the RSVP head count, once', async () => {
    const { service, repo, addGuest, actor } = await usher();
    const g = addGuest('Budi', { maxPax: 4 });
    repo.rsvps.set(g.id, { guestId: g.id, status: 'attending', pax: 3, note: null, createdAt: NOW, updatedAt: NOW });
    const first = await service.checkIn(WEDDING, actor, input({ code: `https://contoh.id/hadir/${g.checkinCode}` }), NOW);
    expect(first.alreadyCheckedIn).toBe(false);
    expect(first.checkin).toMatchObject({ guestName: 'Budi', pax: 3, method: 'qr', by: 'Meja 1', rsvp: { status: 'attending', pax: 3 } });
    const again = await service.checkIn(WEDDING, actor, input({ code: g.checkinCode.toLowerCase(), pax: 9 }), NOW);
    expect(again.alreadyCheckedIn).toBe(true);
    expect(again.checkin.pax).toBe(3);
    expect(again.summary.checkedIn).toBe(1);
  });

  it('needs the Eksklusif plan for links and check-ins', async () => {
    const { service, addGuest, actor, plans } = await usher();
    plans.checkin = false;
    const g = addGuest('Budi');
    await expect(service.checkIn(WEDDING, actor, input({ code: g.checkinCode }), NOW)).rejects.toThrow('mulai paket Eksklusif');
    await expect(service.createAccess(WEDDING, OWNER, { label: 'Meja 2' }, NOW)).rejects.toThrow('mulai paket Eksklusif');
    await expect(service.createScreenLink(WEDDING, OWNER)).rejects.toThrow('mulai paket Eksklusif');
  });

  it('treats a code of another wedding as unknown', async () => {
    const { service, addGuest, actor } = await usher();
    const g = addGuest('Orang lain', { weddingId: OTHER });
    await expect(service.checkIn(WEDDING, actor, input({ code: g.checkinCode }), NOW)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.checkIn(WEDDING, actor, input({ code: 'bukan-kode' }), NOW)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('checks in from the name search with a corrected head count, then edits and undoes it', async () => {
    const { service, addGuest, actor } = await usher();
    const g = addGuest('Citra');
    const res = await service.checkIn(WEDDING, actor, input({ guestId: g.id, pax: 2 }), NOW);
    expect(res.checkin).toMatchObject({ method: 'search', pax: 2 });
    expect((await service.update(WEDDING, g.id, { pax: 5 })).checkin.pax).toBe(5);
    await service.undo(WEDDING, g.id);
    await expect(service.undo(WEDDING, g.id)).rejects.toBeInstanceOf(NotFoundException);
    expect((await service.search(actor.access, 'cit'))[0]).toMatchObject({ name: 'Citra', checkin: null });
  });

  it('adds walk-in guests to the list, checked in', async () => {
    const { service, repo, actor } = await usher();
    const res = await service.walkIn(WEDDING, actor, walkInInputSchema.parse({ name: 'Tamu Baru', pax: 2 }), NOW);
    expect(res.checkin).toMatchObject({ guestName: 'Tamu Baru', method: 'walk_in', pax: 2 });
    expect(repo.guests[0]!.checkinCode).toMatch(/^[0-9A-Z]{12}$/);
    expect(res.summary.walkIns).toBe(1);
  });

  it('records the couple when they check guests in from the dashboard', async () => {
    const { service, addGuest } = setup();
    const g = addGuest('Dewi');
    const res = await service.checkIn(WEDDING, { kind: 'couple', userId: OWNER }, input({ guestId: g.id }), NOW);
    expect(res.checkin.by).toBe('Mempelai');
  });

  it('shows the guest their pass', async () => {
    const { service, addGuest } = setup();
    const g = addGuest('Eka', { maxPax: 3 });
    expect(await service.pass(g.checkinCode)).toEqual({
      guestName: 'Eka',
      maxPax: 3,
      wedding: { title: 'Dimas & Ayu', slug: 'dimas-ayu', groom: 'Dimas', bride: 'Ayu' },
      checkedInAt: null,
    });
    await expect(service.pass('ZZZZZZZZZZZZ')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('time rules', () => {
  it('keeps plausible device scan times only', () => {
    expect(scanTime('2027-07-10T02:00:00Z', NOW).toISOString()).toBe('2027-07-10T02:00:00.000Z');
    expect(scanTime('2027-07-10T04:00:00Z', NOW)).toBe(NOW); // an hour in the future
    expect(scanTime('2027-07-01T00:00:00Z', NOW)).toBe(NOW); // days old
    expect(scanTime(undefined, NOW)).toBe(NOW);
  });

  it('ends links at the end of the chosen day in the wedding time zone', () => {
    expect(accessExpiry({ ...INFO, timezone: 'Asia/Makassar' }, '2027-07-10', NOW).toISOString()).toBe('2027-07-10T15:59:59.000Z');
    expect(accessExpiry({ ...INFO, events: [] }, undefined, NOW).getTime()).toBe(NOW.getTime() + 30 * 24 * 3600_000);
  });
});

describe('live events', () => {
  it('publishes created, updated and deleted check-ins with the new totals, never a repeat scan', async () => {
    const { service, addGuest, published } = setup();
    const g = addGuest('Fajar');
    const couple = { kind: 'couple' as const, userId: OWNER };
    await service.checkIn(WEDDING, couple, input({ code: g.checkinCode }), NOW);
    await service.checkIn(WEDDING, couple, input({ code: g.checkinCode }), NOW);
    await service.update(WEDDING, g.id, { pax: 4 });
    await service.walkIn(WEDDING, couple, walkInInputSchema.parse({ name: 'Gita' }), NOW);
    await service.undo(WEDDING, g.id);
    expect(published.map((p) => [p.weddingId === WEDDING, p.event.type, p.event.summary.checkedIn])).toEqual([
      [true, 'created', 1],
      [true, 'updated', 1],
      [true, 'created', 2],
      [true, 'deleted', 1],
    ]);
    expect(published[1]!.event).toMatchObject({ checkin: { pax: 4, guestName: 'Fajar' } });
    expect(published[3]!.event).toMatchObject({ guestId: g.id });
  });

  it('announces revoked usher links so their phones are disconnected', async () => {
    const { service, revoked } = setup();
    const { access } = await service.createAccess(WEDDING, OWNER, { label: 'Meja 1' }, NOW);
    await service.revokeAccess(WEDDING, OWNER, access.id, NOW);
    expect(revoked).toEqual([access.id]);
  });

  it('reads cookies from the socket handshake', () => {
    expect(parseCookies('wi_session=abc; wi_usher=x%2By;bad; =z')).toEqual({ wi_session: 'abc', wi_usher: 'x+y' });
    expect(parseCookies(undefined)).toEqual({});
  });
});

describe('souvenir & angpao desk', () => {
  it('hands one souvenir automatically when turned on, and records envelopes and gifts', async () => {
    const { service, addGuest } = setup();
    const couple = { kind: 'couple' as const, userId: OWNER };
    const before = await service.checkIn(WEDDING, couple, input({ guestId: addGuest('Tanpa souvenir').id }), NOW);
    expect(before.checkin.souvenirQty).toBe(0);
    await service.saveSettings(WEDDING, OWNER, { souvenirEnabled: true, souvenirAuto: true, souvenirStock: 300, angpaoEnabled: true, welcomeText: null });
    const g = addGuest('Hana');
    const res = await service.checkIn(WEDDING, couple, input({ guestId: g.id }), NOW);
    expect(res.checkin.souvenirQty).toBe(1);
    const after = await service.update(WEDDING, g.id, { souvenirQty: 2, angpaoQty: 1, giftNote: 'Kado: rice cooker' });
    expect(after.checkin).toMatchObject({ souvenirQty: 2, angpaoQty: 1, giftNote: 'Kado: rice cooker' });
    expect(after.summary).toMatchObject({ souvenirGiven: 2, souvenirStock: 300, angpao: 1, gifts: 1 });
  });

  it('tells ushers which desk tools are on', async () => {
    const { service } = setup();
    await service.saveSettings(WEDDING, OWNER, { souvenirEnabled: true, souvenirAuto: false, souvenirStock: null, angpaoEnabled: false, welcomeText: null });
    const { token, pin } = await service.createAccess(WEDDING, OWNER, { label: 'Meja' }, NOW);
    const { me } = await service.login({ token, pin }, {}, NOW);
    expect(me.settings).toEqual({ souvenirEnabled: true, souvenirAuto: false, angpaoEnabled: false });
  });
});

describe('offline queue', () => {
  it('applies a resent walk-in once (same clientRef)', async () => {
    const { service, repo } = setup();
    const couple = { kind: 'couple' as const, userId: OWNER };
    const body = walkInInputSchema.parse({ name: 'Indra', pax: 2, clientRef: randomUUID() });
    const first = await service.walkIn(WEDDING, couple, body, NOW);
    const again = await service.walkIn(WEDDING, couple, body, NOW);
    expect(again.alreadyCheckedIn).toBe(true);
    expect(again.checkin.guestId).toBe(first.checkin.guestId);
    expect(repo.guests).toHaveLength(1);
  });

  it('gives ushers the whole roster with QR codes for offline use', async () => {
    const { service, addGuest } = setup();
    const g = addGuest('Joko');
    const { token, pin } = await service.createAccess(WEDDING, OWNER, { label: 'Meja' }, NOW);
    const access = (await service.validateSession((await service.login({ token, pin }, {}, NOW)).token, NOW))!;
    expect(await service.roster(access)).toEqual([
      { id: g.id, name: 'Joko', groupName: null, maxPax: 2, checkinCode: g.checkinCode, rsvp: null, checkedIn: false },
    ]);
  });
});

describe('welcome screen', () => {
  it('works with its link only, shows names and theme, and stops when the link is replaced', async () => {
    const { service, addGuest } = setup();
    const token = await service.createScreenLink(WEDDING, OWNER);
    expect(token).toMatch(USHER_TOKEN);
    expect(await service.validateScreen(token)).toBe(WEDDING);
    await service.checkIn(WEDDING, { kind: 'couple', userId: OWNER }, input({ guestId: addGuest('Kartika', { groupName: 'Keluarga' }).id }), NOW);
    const info = await service.screenInfo(token);
    expect(info).toMatchObject({ welcomeText: 'Selamat datang', checkedIn: 1, wedding: { groom: 'Dimas', bride: 'Ayu', date: '2027-07-10' } });
    expect(info.recent).toEqual([{ guestName: 'Kartika', groupName: 'Keluarga', pax: 1, checkedInAt: NOW.toISOString() }]);
    expect(info.theme).not.toBeNull();
    const next = await service.createScreenLink(WEDDING, OWNER);
    expect(await service.validateScreen(token)).toBeNull();
    expect(await service.validateScreen(next)).toBe(WEDDING);
    await service.removeScreenLink(WEDDING, OWNER);
    await expect(service.screenInfo(next)).rejects.toBeInstanceOf(NotFoundException);
  });
});
