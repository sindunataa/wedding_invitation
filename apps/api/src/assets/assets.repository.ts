import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, inArray, sum } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { type AssetRecord, assets } from '../database/schema';

@Injectable()
export class AssetsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(row: Omit<AssetRecord, 'createdAt'>): Promise<AssetRecord> {
    const [created] = await this.db.insert(assets).values(row).returning();
    return created!;
  }

  listByWedding(weddingId: string): Promise<AssetRecord[]> {
    return this.db.select().from(assets).where(eq(assets.weddingId, weddingId)).orderBy(desc(assets.createdAt));
  }

  async findInWedding(weddingId: string, id: string): Promise<AssetRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(assets)
      .where(and(eq(assets.weddingId, weddingId), eq(assets.id, id)))
      .limit(1);
    return row;
  }

  /** Assets of the wedding among `ids` (unknown or foreign ids are ignored). */
  findMany(weddingId: string, ids: string[]): Promise<AssetRecord[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(assets)
      .where(and(eq(assets.weddingId, weddingId), inArray(assets.id, ids)));
  }

  async usage(weddingId: string): Promise<{ count: number; bytes: number }> {
    const [row] = await this.db
      .select({ count: count(), bytes: sum(assets.sizeBytes) })
      .from(assets)
      .where(eq(assets.weddingId, weddingId));
    return { count: row?.count ?? 0, bytes: Number(row?.bytes ?? 0) };
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(assets).where(eq(assets.id, id));
  }
}
