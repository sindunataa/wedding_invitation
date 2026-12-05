import { Inject, Injectable } from '@nestjs/common';
import type { DesignDocument } from '@wedding/design-schema';
import type { WeddingPlan, WeddingStatus } from '@wedding/types';
import { and, eq, inArray } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { assets, designDocuments, weddings } from '../database/schema';

@Injectable()
export class PlansRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async wedding(weddingId: string): Promise<{ plan: WeddingPlan | null; status: WeddingStatus } | undefined> {
    const [row] = await this.db
      .select({ plan: weddings.plan, status: weddings.status })
      .from(weddings)
      .where(eq(weddings.id, weddingId))
      .limit(1);
    return row;
  }

  async document(weddingId: string): Promise<DesignDocument | undefined> {
    const [row] = await this.db
      .select({ document: designDocuments.document })
      .from(designDocuments)
      .where(eq(designDocuments.weddingId, weddingId))
      .limit(1);
    return row?.document;
  }

  /** Which of these asset ids are videos of the wedding. */
  async videoIds(weddingId: string, ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .select({ id: assets.id })
      .from(assets)
      .where(and(eq(assets.weddingId, weddingId), eq(assets.kind, 'video'), inArray(assets.id, ids)));
    return new Set(rows.map((r) => r.id));
  }
}
