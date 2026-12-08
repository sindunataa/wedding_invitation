import { Inject, Injectable } from '@nestjs/common';
import type { OrderStatus } from '@wedding/types';
import { and, count, desc, eq, ilike, or, type SQL, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { designDocuments, orders, users, weddings } from '../database/schema';

/** `%` and `_` typed by the admin are matched literally. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

@Injectable()
export class AdminRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listOrders(filter: { status?: OrderStatus; q?: string }, limit: number, offset: number) {
    const conditions: (SQL | undefined)[] = [filter.status ? eq(orders.status, filter.status) : undefined];
    if (filter.q) {
      const pattern = like(filter.q);
      conditions.push(or(ilike(orders.code, pattern), ilike(users.email, pattern), ilike(weddings.title, pattern)));
    }
    const where = and(...conditions);
    const base = this.db
      .select({
        order: orders,
        buyerName: users.name,
        buyerEmail: users.email,
        weddingTitle: weddings.title,
        weddingSlug: weddings.slug,
      })
      .from(orders)
      .leftJoin(users, eq(users.id, orders.userId))
      .leftJoin(weddings, eq(weddings.id, orders.weddingId))
      .where(where);
    const [rows, [total]] = await Promise.all([
      base.orderBy(desc(orders.createdAt)).limit(limit).offset(offset),
      this.db
        .select({ n: count() })
        .from(orders)
        .leftJoin(users, eq(users.id, orders.userId))
        .leftJoin(weddings, eq(weddings.id, orders.weddingId))
        .where(where),
    ]);
    return { rows, total: total?.n ?? 0 };
  }

  async summary() {
    // Calendar month in WIB, where the business runs.
    const monthStart = sql`(date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')`;
    const [row] = await this.db
      .select({
        paidCount: sql<number>`count(*) filter (where ${orders.status} = 'paid' and ${orders.paidAt} >= ${monthStart})::int`,
        paidAmount: sql<number>`coalesce(sum(${orders.amount}) filter (where ${orders.status} = 'paid' and ${orders.paidAt} >= ${monthStart}), 0)::int`,
        pending: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
      })
      .from(orders);
    return row ?? { paidCount: 0, paidAmount: 0, pending: 0 };
  }

  /** Designs per template they are based on (`source.templateId` in the Design JSON). */
  async designCountsByTemplate(): Promise<Map<string, number>> {
    const templateId = sql<string | null>`${designDocuments.document} -> 'source' ->> 'templateId'`;
    const rows = await this.db
      .select({ templateId, n: count() })
      .from(designDocuments)
      .where(sql`${templateId} is not null`)
      .groupBy(templateId);
    return new Map(rows.map((r) => [r.templateId!, r.n]));
  }
}
