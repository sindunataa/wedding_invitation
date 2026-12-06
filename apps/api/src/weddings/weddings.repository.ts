import { Inject, Injectable } from '@nestjs/common';
import { type CoupleInput, type EventInput, type IdentitySnapshot, PARTNER_ROLES, type WeddingStatus } from '@wedding/types';
import { and, asc, count, desc, eq, getTableColumns, gt, ne, type SQL, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { isUniqueViolation } from '../database/errors';
import {
  type WeddingCoupleRecord,
  weddingCouples,
  type WeddingEventRecord,
  weddingEvents,
  type WeddingRecord,
  weddings,
} from '../database/schema';

/** A wedding with its couple rows and events (ordered). */
export interface WeddingAggregate {
  wedding: WeddingRecord;
  couple: WeddingCoupleRecord[];
  events: WeddingEventRecord[];
}

export type WeddingListRow = WeddingRecord & { firstEventDate: string | null };

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Saved with a couple/events edit of a paid wedding. */
export interface IdentityUpdate {
  lock: IdentitySnapshot;
  /** The edit changes the locked names/dates: take one identity correction. */
  useCorrection: boolean;
}

/** A correction was needed but none is left (another request may just have used the last one). */
export class NoCorrectionLeftError extends Error {
  constructor() {
    super('No identity correction left');
  }
}

@Injectable()
export class WeddingsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  listByOwner(ownerId: string): Promise<WeddingListRow[]> {
    return this.db
      .select({
        ...getTableColumns(weddings),
        firstEventDate: sql<string | null>`min(${weddingEvents.date})::text`,
      })
      .from(weddings)
      .leftJoin(weddingEvents, eq(weddingEvents.weddingId, weddings.id))
      .where(eq(weddings.ownerId, ownerId))
      .groupBy(weddings.id)
      .orderBy(desc(weddings.updatedAt));
  }

  async countByOwner(ownerId: string): Promise<number> {
    const [row] = await this.db.select({ n: count() }).from(weddings).where(eq(weddings.ownerId, ownerId));
    return row?.n ?? 0;
  }

  async findOwnerId(id: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ ownerId: weddings.ownerId })
      .from(weddings)
      .where(eq(weddings.id, id))
      .limit(1);
    return row?.ownerId;
  }

  findById(id: string): Promise<WeddingAggregate | undefined> {
    return this.findOne(eq(weddings.id, id));
  }

  findBySlug(slug: string): Promise<WeddingAggregate | undefined> {
    return this.findOne(eq(weddings.slug, slug));
  }

  findByPreviewToken(token: string): Promise<WeddingAggregate | undefined> {
    return this.findOne(eq(weddings.previewToken, token));
  }

  async setPreviewLink(id: string, link: { token: string; expiresAt: Date } | null): Promise<void> {
    await this.db
      .update(weddings)
      .set({ previewToken: link?.token ?? null, previewExpiresAt: link?.expiresAt ?? null })
      .where(eq(weddings.id, id));
  }

  async slugTaken(slug: string, exceptWeddingId?: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: weddings.id })
      .from(weddings)
      .where(and(eq(weddings.slug, slug), exceptWeddingId ? ne(weddings.id, exceptWeddingId) : undefined))
      .limit(1);
    return row !== undefined;
  }

  /** Creates the wedding and its two couple rows. Returns undefined when the slug is taken. */
  create(data: {
    ownerId: string;
    slug: string;
    title: string;
    groomNickname: string;
    brideNickname: string;
  }): Promise<WeddingRecord | undefined> {
    return this.db.transaction(async (tx) => {
      const [wedding] = await tx
        .insert(weddings)
        .values({ ownerId: data.ownerId, slug: data.slug, title: data.title })
        .onConflictDoNothing({ target: weddings.slug })
        .returning();
      if (!wedding) {
        return undefined;
      }
      await tx.insert(weddingCouples).values([
        { weddingId: wedding.id, role: 'groom', nickname: data.groomNickname },
        { weddingId: wedding.id, role: 'bride', nickname: data.brideNickname },
      ]);
      return wedding;
    });
  }

  /** Returns false when the new slug is already used by another wedding. */
  async updateBasic(
    id: string,
    data: { title: string; slug: string; timezone: string },
  ): Promise<boolean> {
    try {
      await this.db.update(weddings).set(data).where(eq(weddings.id, id));
      return true;
    } catch (err) {
      if (isUniqueViolation(err, 'weddings_slug_unique')) {
        return false;
      }
      throw err;
    }
  }

  async replaceCouple(id: string, couple: CoupleInput, identity?: IdentityUpdate): Promise<void> {
    await this.db.transaction(async (tx) => {
      if (identity) await this.updateIdentity(tx, id, identity);
      for (const role of PARTNER_ROLES) {
        const person = couple[role];
        await tx
          .insert(weddingCouples)
          .values({ weddingId: id, role, ...person })
          .onConflictDoUpdate({
            target: [weddingCouples.weddingId, weddingCouples.role],
            set: { ...person, updatedAt: new Date() },
          });
      }
      await tx.update(weddings).set({ updatedAt: new Date() }).where(eq(weddings.id, id));
    });
  }

  /**
   * Replaces the whole event list (the editor saves the list as one form). Event ids change on
   * every save; switch to per-id upserts once something (e.g. RSVP per event) references them.
   */
  async replaceEvents(id: string, events: EventInput[], identity?: IdentityUpdate): Promise<void> {
    await this.db.transaction(async (tx) => {
      if (identity) await this.updateIdentity(tx, id, identity);
      await tx.delete(weddingEvents).where(eq(weddingEvents.weddingId, id));
      if (events.length > 0) {
        await tx
          .insert(weddingEvents)
          .values(events.map((event, sortOrder) => ({ ...event, weddingId: id, sortOrder })));
      }
      await tx.update(weddings).set({ updatedAt: new Date() }).where(eq(weddings.id, id));
    });
  }

  /**
   * Stores the new identity lock in the same transaction as the edit. A paid correction takes one
   * from identity_corrections_left only while one is left; otherwise the whole edit rolls back.
   */
  private async updateIdentity(tx: Tx, id: string, { lock, useCorrection }: IdentityUpdate): Promise<void> {
    const rows = await tx
      .update(weddings)
      .set({
        identityLock: lock,
        ...(useCorrection && { identityCorrectionsLeft: sql`${weddings.identityCorrectionsLeft} - 1` }),
      })
      .where(and(eq(weddings.id, id), useCorrection ? gt(weddings.identityCorrectionsLeft, 0) : undefined))
      .returning({ id: weddings.id });
    if (rows.length === 0) throw new NoCorrectionLeftError();
  }

  async setStatus(id: string, status: WeddingStatus, publishedAt: Date | null): Promise<void> {
    await this.db.update(weddings).set({ status, publishedAt }).where(eq(weddings.id, id));
  }

  /** Couple rows and events go with it (ON DELETE CASCADE). */
  async delete(id: string): Promise<void> {
    await this.db.delete(weddings).where(eq(weddings.id, id));
  }

  private async findOne(where: SQL): Promise<WeddingAggregate | undefined> {
    const [wedding] = await this.db.select().from(weddings).where(where).limit(1);
    if (!wedding) {
      return undefined;
    }
    const [couple, events] = await Promise.all([
      this.db.select().from(weddingCouples).where(eq(weddingCouples.weddingId, wedding.id)),
      this.db
        .select()
        .from(weddingEvents)
        .where(eq(weddingEvents.weddingId, wedding.id))
        .orderBy(asc(weddingEvents.sortOrder)),
    ]);
    return { wedding, couple, events };
  }
}
