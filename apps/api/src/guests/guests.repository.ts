import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { type GuestCheckinRecord, guestCheckins, type GuestRecord, guests, type RsvpRecord, rsvps } from '../database/schema';

export type GuestWithRsvp = GuestRecord & { rsvp: RsvpRecord | null; checkin: GuestCheckinRecord | null };
export type NewGuest = Pick<GuestRecord, 'weddingId' | 'name' | 'phone' | 'groupName' | 'maxPax' | 'token' | 'checkinCode'>;

@Injectable()
export class GuestsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  private withRsvp() {
    return this.db
      .select({ guest: guests, rsvp: rsvps, checkin: guestCheckins })
      .from(guests)
      .leftJoin(rsvps, eq(rsvps.guestId, guests.id))
      .leftJoin(guestCheckins, eq(guestCheckins.guestId, guests.id));
  }

  async listByWedding(weddingId: string): Promise<GuestWithRsvp[]> {
    const rows = await this.withRsvp().where(eq(guests.weddingId, weddingId)).orderBy(desc(guests.createdAt));
    return rows.map((r) => ({ ...r.guest, rsvp: r.rsvp, checkin: r.checkin }));
  }

  async count(weddingId: string): Promise<number> {
    const [row] = await this.db.select({ n: count() }).from(guests).where(eq(guests.weddingId, weddingId));
    return row?.n ?? 0;
  }

  async stats(weddingId: string) {
    const [row] = await this.db
      .select({
        guests: count(),
        invitedPax: sql<number>`coalesce(sum(${guests.maxPax}), 0)`.mapWith(Number),
        opened: sql<number>`count(*) filter (where ${guests.openedAt} is not null)`.mapWith(Number),
        attending: sql<number>`count(*) filter (where ${rsvps.status} = 'attending')`.mapWith(Number),
        attendingPax: sql<number>`coalesce(sum(${rsvps.pax}) filter (where ${rsvps.status} = 'attending'), 0)`.mapWith(Number),
        notAttending: sql<number>`count(*) filter (where ${rsvps.status} = 'not_attending')`.mapWith(Number),
        maybe: sql<number>`count(*) filter (where ${rsvps.status} = 'maybe')`.mapWith(Number),
      })
      .from(guests)
      .leftJoin(rsvps, eq(rsvps.guestId, guests.id))
      .where(eq(guests.weddingId, weddingId));
    const r = row ?? { guests: 0, invitedPax: 0, opened: 0, attending: 0, attendingPax: 0, notAttending: 0, maybe: 0 };
    return { ...r, pending: r.guests - r.attending - r.notAttending - r.maybe };
  }

  createMany(rows: NewGuest[]): Promise<GuestRecord[]> {
    return this.db.insert(guests).values(rows).returning();
  }

  async findInWedding(weddingId: string, id: string): Promise<GuestWithRsvp | undefined> {
    const [row] = await this.withRsvp().where(and(eq(guests.weddingId, weddingId), eq(guests.id, id))).limit(1);
    return row && { ...row.guest, rsvp: row.rsvp, checkin: row.checkin };
  }

  async findByToken(token: string): Promise<GuestWithRsvp | undefined> {
    const [row] = await this.withRsvp().where(eq(guests.token, token)).limit(1);
    return row && { ...row.guest, rsvp: row.rsvp, checkin: row.checkin };
  }

  async update(id: string, data: Partial<Pick<GuestRecord, 'name' | 'phone' | 'groupName' | 'maxPax'>>): Promise<void> {
    await this.db.update(guests).set(data).where(eq(guests.id, id));
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(guests).where(eq(guests.id, id));
  }

  /** Counts a browser visit; keeps the first visit time. */
  async markOpened(id: string): Promise<void> {
    await this.db
      .update(guests)
      .set({ openCount: sql`${guests.openCount} + 1`, openedAt: sql`coalesce(${guests.openedAt}, now())` })
      .where(eq(guests.id, id));
  }

  async upsertRsvp(guestId: string, data: Pick<RsvpRecord, 'status' | 'pax' | 'note'>): Promise<RsvpRecord> {
    const now = new Date();
    const [row] = await this.db
      .insert(rsvps)
      .values({ guestId, ...data, updatedAt: now })
      .onConflictDoUpdate({ target: rsvps.guestId, set: { ...data, updatedAt: now } })
      .returning();
    return row!;
  }
}
