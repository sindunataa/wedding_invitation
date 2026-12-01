import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, lt, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { weddingWishes, type WishRecord } from '../database/schema';

@Injectable()
export class WishesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(row: Omit<WishRecord, 'createdAt' | 'hidden'>): Promise<WishRecord> {
    const [created] = await this.db.insert(weddingWishes).values(row).returning();
    return created!;
  }

  /** Visible wishes, newest first, older than `before` (for "load more"). */
  listPublic(weddingId: string, before: Date | undefined, limit: number): Promise<WishRecord[]> {
    return this.db
      .select()
      .from(weddingWishes)
      .where(
        and(
          eq(weddingWishes.weddingId, weddingId),
          eq(weddingWishes.hidden, false),
          before ? lt(weddingWishes.createdAt, before) : undefined,
        ),
      )
      .orderBy(desc(weddingWishes.createdAt))
      .limit(limit);
  }

  listAll(weddingId: string, limit: number): Promise<WishRecord[]> {
    return this.db
      .select()
      .from(weddingWishes)
      .where(eq(weddingWishes.weddingId, weddingId))
      .orderBy(desc(weddingWishes.createdAt))
      .limit(limit);
  }

  async counts(weddingId: string): Promise<{ total: number; hidden: number; audio: number; video: number }> {
    const [row] = await this.db
      .select({
        total: count(),
        hidden: sql<number>`count(*) filter (where ${weddingWishes.hidden})`.mapWith(Number),
        audio: sql<number>`count(*) filter (where ${weddingWishes.mediaKind} = 'audio')`.mapWith(Number),
        video: sql<number>`count(*) filter (where ${weddingWishes.mediaKind} = 'video')`.mapWith(Number),
      })
      .from(weddingWishes)
      .where(eq(weddingWishes.weddingId, weddingId));
    return { total: row?.total ?? 0, hidden: row?.hidden ?? 0, audio: row?.audio ?? 0, video: row?.video ?? 0 };
  }

  async findInWedding(weddingId: string, id: string): Promise<WishRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(weddingWishes)
      .where(and(eq(weddingWishes.weddingId, weddingId), eq(weddingWishes.id, id)))
      .limit(1);
    return row;
  }

  async setHidden(id: string, hidden: boolean): Promise<WishRecord | undefined> {
    const [row] = await this.db.update(weddingWishes).set({ hidden }).where(eq(weddingWishes.id, id)).returning();
    return row;
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(weddingWishes).where(eq(weddingWishes.id, id));
  }
}
