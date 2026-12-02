import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gt, ilike, isNull, or, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import {
  type CheckinSettingsRecord,
  checkinSettings,
  type GuestCheckinRecord,
  guestCheckins,
  type GuestRecord,
  guests,
  type RsvpRecord,
  rsvps,
  type UsherAccessRecord,
  usherAccesses,
  usherSessions,
} from '../database/schema';

export type GuestForCheckin = GuestRecord & { rsvp: RsvpRecord | null; checkin: GuestCheckinRecord | null };
export type CheckinRow = GuestCheckinRecord & {
  guest: Pick<GuestRecord, 'name' | 'groupName' | 'maxPax'>;
  rsvp: Pick<RsvpRecord, 'status' | 'pax'> | null;
  usherLabel: string | null;
};
export type NewCheckin = Pick<GuestCheckinRecord, 'guestId' | 'weddingId' | 'pax' | 'method' | 'checkedInAt'> &
  Partial<Pick<GuestCheckinRecord, 'usherAccessId' | 'checkedInBy' | 'note' | 'souvenirQty' | 'clientRef'>>;
export type CheckinPatch = Partial<Pick<GuestCheckinRecord, 'pax' | 'souvenirQty' | 'angpaoQty' | 'giftNote'>>;
export type SettingsPatch = Partial<Omit<CheckinSettingsRecord, 'weddingId' | 'updatedAt'>>;
export type NewWalkInGuest = Pick<GuestRecord, 'weddingId' | 'name' | 'groupName' | 'maxPax' | 'token' | 'checkinCode'>;

@Injectable()
export class CheckinsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  // ------------------------------------------------------------------ usher accesses

  async createAccess(data: Pick<UsherAccessRecord, 'weddingId' | 'label' | 'tokenHash' | 'pinHash' | 'expiresAt'>): Promise<UsherAccessRecord> {
    const [row] = await this.db.insert(usherAccesses).values(data).returning();
    return row!;
  }

  listAccesses(weddingId: string): Promise<UsherAccessRecord[]> {
    return this.db.select().from(usherAccesses).where(eq(usherAccesses.weddingId, weddingId)).orderBy(desc(usherAccesses.createdAt));
  }

  async findAccessInWedding(weddingId: string, id: string): Promise<UsherAccessRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(usherAccesses)
      .where(and(eq(usherAccesses.weddingId, weddingId), eq(usherAccesses.id, id)))
      .limit(1);
    return row;
  }

  async findAccessByTokenHash(tokenHash: string): Promise<UsherAccessRecord | undefined> {
    const [row] = await this.db.select().from(usherAccesses).where(eq(usherAccesses.tokenHash, tokenHash)).limit(1);
    return row;
  }

  /** Revokes the link and signs out every phone that used it. */
  async revokeAccess(id: string, at: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.update(usherAccesses).set({ revokedAt: at }).where(and(eq(usherAccesses.id, id), isNull(usherAccesses.revokedAt)));
      await tx.delete(usherSessions).where(eq(usherSessions.usherAccessId, id));
    });
  }

  async touchAccess(id: string, at: Date): Promise<void> {
    await this.db.update(usherAccesses).set({ lastUsedAt: at }).where(eq(usherAccesses.id, id));
  }

  // ------------------------------------------------------------------ usher sessions

  async createSession(data: { id: string; usherAccessId: string; expiresAt: Date; userAgent?: string | null }): Promise<void> {
    await this.db.insert(usherSessions).values(data);
  }

  /** The session's access, when both are still valid at `now`. */
  async findActiveSession(id: string, now: Date): Promise<UsherAccessRecord | undefined> {
    const [row] = await this.db
      .select({ access: usherAccesses })
      .from(usherSessions)
      .innerJoin(usherAccesses, eq(usherSessions.usherAccessId, usherAccesses.id))
      .where(
        and(eq(usherSessions.id, id), gt(usherSessions.expiresAt, now), gt(usherAccesses.expiresAt, now), isNull(usherAccesses.revokedAt)),
      )
      .limit(1);
    return row?.access;
  }

  async deleteSession(id: string): Promise<void> {
    await this.db.delete(usherSessions).where(eq(usherSessions.id, id));
  }

  // ------------------------------------------------------------------ guests & check-ins

  private guestQuery() {
    return this.db
      .select({ guest: guests, rsvp: rsvps, checkin: guestCheckins })
      .from(guests)
      .leftJoin(rsvps, eq(rsvps.guestId, guests.id))
      .leftJoin(guestCheckins, eq(guestCheckins.guestId, guests.id));
  }

  async findGuestByCode(code: string): Promise<GuestForCheckin | undefined> {
    const [row] = await this.guestQuery().where(eq(guests.checkinCode, code)).limit(1);
    return row && { ...row.guest, rsvp: row.rsvp, checkin: row.checkin };
  }

  async findGuestInWedding(weddingId: string, guestId: string): Promise<GuestForCheckin | undefined> {
    const [row] = await this.guestQuery().where(and(eq(guests.weddingId, weddingId), eq(guests.id, guestId))).limit(1);
    return row && { ...row.guest, rsvp: row.rsvp, checkin: row.checkin };
  }

  /** Guests whose name or group contains `query` (all guests, by name, when it is empty). */
  async searchGuests(weddingId: string, query: string, limit: number): Promise<GuestForCheckin[]> {
    const like = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const rows = await this.guestQuery()
      .where(
        and(
          eq(guests.weddingId, weddingId),
          query ? or(ilike(guests.name, like), ilike(guests.groupName, like)) : undefined,
        ),
      )
      .orderBy(asc(guests.name))
      .limit(limit);
    return rows.map((r) => ({ ...r.guest, rsvp: r.rsvp, checkin: r.checkin }));
  }

  async countGuests(weddingId: string): Promise<number> {
    const [row] = await this.db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(guests).where(eq(guests.weddingId, weddingId));
    return row?.n ?? 0;
  }

  /**
   * Inserts the check-in unless the guest already has one (or the same queued request was applied
   * before). Returns true when it was inserted.
   */
  async insertCheckin(data: NewCheckin): Promise<boolean> {
    const rows = await this.db.insert(guestCheckins).values(data).onConflictDoNothing().returning();
    return rows.length > 0;
  }

  /** The guest a queued request already checked in (see clientRef). */
  async findGuestIdByClientRef(clientRef: string): Promise<{ guestId: string; weddingId: string } | undefined> {
    const [row] = await this.db
      .select({ guestId: guestCheckins.guestId, weddingId: guestCheckins.weddingId })
      .from(guestCheckins)
      .where(eq(guestCheckins.clientRef, clientRef))
      .limit(1);
    return row;
  }

  /** A guest who was not on the list, created and checked in at once. */
  async createWalkIn(guest: NewWalkInGuest, checkin: Omit<NewCheckin, 'guestId' | 'weddingId'>): Promise<GuestRecord> {
    return this.db.transaction(async (tx) => {
      const [created] = await tx.insert(guests).values(guest).returning();
      await tx.insert(guestCheckins).values({ ...checkin, guestId: created!.id, weddingId: guest.weddingId });
      return created!;
    });
  }

  async updateCheckin(guestId: string, patch: CheckinPatch): Promise<void> {
    await this.db.update(guestCheckins).set(patch).where(eq(guestCheckins.guestId, guestId));
  }

  /** Every guest with what the usher's phone needs to work offline. */
  async roster(weddingId: string, limit: number) {
    return this.db
      .select({
        id: guests.id,
        name: guests.name,
        groupName: guests.groupName,
        maxPax: guests.maxPax,
        checkinCode: guests.checkinCode,
        rsvpStatus: rsvps.status,
        rsvpPax: rsvps.pax,
        checkedIn: sql<boolean>`${guestCheckins.guestId} is not null`,
      })
      .from(guests)
      .leftJoin(rsvps, eq(rsvps.guestId, guests.id))
      .leftJoin(guestCheckins, eq(guestCheckins.guestId, guests.id))
      .where(eq(guests.weddingId, weddingId))
      .orderBy(asc(guests.name))
      .limit(limit);
  }

  /** Latest arrivals for the welcome screen: names only. */
  recentArrivals(weddingId: string, limit: number) {
    return this.db
      .select({ guestName: guests.name, groupName: guests.groupName, pax: guestCheckins.pax, checkedInAt: guestCheckins.checkedInAt })
      .from(guestCheckins)
      .innerJoin(guests, eq(guests.id, guestCheckins.guestId))
      .where(eq(guestCheckins.weddingId, weddingId))
      .orderBy(desc(guestCheckins.checkedInAt))
      .limit(limit);
  }

  // ------------------------------------------------------------------ settings

  async findSettings(weddingId: string): Promise<CheckinSettingsRecord | undefined> {
    const [row] = await this.db.select().from(checkinSettings).where(eq(checkinSettings.weddingId, weddingId)).limit(1);
    return row;
  }

  async saveSettings(weddingId: string, patch: SettingsPatch): Promise<CheckinSettingsRecord> {
    const [row] = await this.db
      .insert(checkinSettings)
      .values({ weddingId, ...patch })
      .onConflictDoUpdate({ target: checkinSettings.weddingId, set: { ...patch, updatedAt: new Date() } })
      .returning();
    return row!;
  }

  async findSettingsByScreenHash(hash: string): Promise<CheckinSettingsRecord | undefined> {
    const [row] = await this.db.select().from(checkinSettings).where(eq(checkinSettings.screenTokenHash, hash)).limit(1);
    return row;
  }

  async deleteCheckin(guestId: string): Promise<void> {
    await this.db.delete(guestCheckins).where(eq(guestCheckins.guestId, guestId));
  }

  /** Check-ins of a wedding, newest first. */
  async listCheckins(weddingId: string, limit?: number): Promise<CheckinRow[]> {
    const query = this.db
      .select({
        checkin: guestCheckins,
        guest: { name: guests.name, groupName: guests.groupName, maxPax: guests.maxPax },
        rsvp: { status: rsvps.status, pax: rsvps.pax },
        usherLabel: usherAccesses.label,
      })
      .from(guestCheckins)
      .innerJoin(guests, eq(guests.id, guestCheckins.guestId))
      .leftJoin(rsvps, eq(rsvps.guestId, guestCheckins.guestId))
      .leftJoin(usherAccesses, eq(usherAccesses.id, guestCheckins.usherAccessId))
      .where(eq(guestCheckins.weddingId, weddingId))
      .orderBy(desc(guestCheckins.checkedInAt));
    const rows = await (limit ? query.limit(limit) : query);
    return rows.map((r) => ({ ...r.checkin, guest: r.guest, rsvp: r.rsvp?.status ? r.rsvp : null, usherLabel: r.usherLabel }));
  }

  async findCheckin(weddingId: string, guestId: string): Promise<CheckinRow | undefined> {
    const rows = await this.db
      .select({
        checkin: guestCheckins,
        guest: { name: guests.name, groupName: guests.groupName, maxPax: guests.maxPax },
        rsvp: { status: rsvps.status, pax: rsvps.pax },
        usherLabel: usherAccesses.label,
      })
      .from(guestCheckins)
      .innerJoin(guests, eq(guests.id, guestCheckins.guestId))
      .leftJoin(rsvps, eq(rsvps.guestId, guestCheckins.guestId))
      .leftJoin(usherAccesses, eq(usherAccesses.id, guestCheckins.usherAccessId))
      .where(and(eq(guestCheckins.weddingId, weddingId), eq(guestCheckins.guestId, guestId)))
      .limit(1);
    const r = rows[0];
    return r && { ...r.checkin, guest: r.guest, rsvp: r.rsvp?.status ? r.rsvp : null, usherLabel: r.usherLabel };
  }

  async summary(weddingId: string) {
    const [row] = await this.db
      .select({
        guests: sql<number>`count(*)`.mapWith(Number),
        invitedPax: sql<number>`coalesce(sum(${guests.maxPax}), 0)`.mapWith(Number),
        rsvpAttending: sql<number>`count(*) filter (where ${rsvps.status} = 'attending')`.mapWith(Number),
        rsvpAttendingPax: sql<number>`coalesce(sum(${rsvps.pax}) filter (where ${rsvps.status} = 'attending'), 0)`.mapWith(Number),
        checkedIn: sql<number>`count(${guestCheckins.guestId})`.mapWith(Number),
        checkedInPax: sql<number>`coalesce(sum(${guestCheckins.pax}), 0)`.mapWith(Number),
        walkIns: sql<number>`count(*) filter (where ${guestCheckins.method} = 'walk_in')`.mapWith(Number),
        souvenirGiven: sql<number>`coalesce(sum(${guestCheckins.souvenirQty}), 0)`.mapWith(Number),
        angpao: sql<number>`coalesce(sum(${guestCheckins.angpaoQty}), 0)`.mapWith(Number),
        gifts: sql<number>`count(${guestCheckins.giftNote})`.mapWith(Number),
      })
      .from(guests)
      .leftJoin(rsvps, eq(rsvps.guestId, guests.id))
      .leftJoin(guestCheckins, eq(guestCheckins.guestId, guests.id))
      .where(eq(guests.weddingId, weddingId));
    return (
      row ?? { guests: 0, invitedPax: 0, rsvpAttending: 0, rsvpAttendingPax: 0, checkedIn: 0, checkedInPax: 0, walkIns: 0, souvenirGiven: 0, angpao: 0, gifts: 0 }
    );
  }
}
