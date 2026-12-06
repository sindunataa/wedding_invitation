import { Inject, Injectable } from '@nestjs/common';
import { type OrderStatus, planRank, type WeddingBilling, type WeddingPlan } from '@wedding/types';
import { and, desc, eq, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { type OrderRecord, orders, paymentNotifications, users, weddingEvents, weddings } from '../database/schema';

export interface WeddingBillingRow extends WeddingBilling {
  ownerId: string;
  lastEventDate: string | null;
}

export type NewOrder = Pick<OrderRecord, 'code' | 'weddingId' | 'userId' | 'amount' | 'items' | 'provider' | 'expiresAt'>;

export interface PaymentFacts {
  paymentType: string | null;
  transactionId: string | null;
}

@Injectable()
export class BillingRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findWedding(weddingId: string): Promise<WeddingBillingRow | undefined> {
    const [row] = await this.db
      .select({
        ownerId: weddings.ownerId,
        plan: weddings.plan,
        keepForever: weddings.keepForever,
        extraYears: weddings.extraYears,
        identityCorrectionsLeft: weddings.identityCorrectionsLeft,
        lastEventDate: sql<string | null>`(select max(${weddingEvents.date})::text from ${weddingEvents} where ${weddingEvents.weddingId} = ${weddings.id})`,
      })
      .from(weddings)
      .where(eq(weddings.id, weddingId))
      .limit(1);
    return row;
  }

  listOrders(weddingId: string): Promise<OrderRecord[]> {
    return this.db.select().from(orders).where(eq(orders.weddingId, weddingId)).orderBy(desc(orders.createdAt)).limit(50);
  }

  async findPending(weddingId: string): Promise<OrderRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(orders)
      .where(and(eq(orders.weddingId, weddingId), eq(orders.status, 'pending')))
      .limit(1);
    return row;
  }

  /** What the receipt email needs: the order, its buyer and the wedding title. */
  async findReceipt(
    code: string,
  ): Promise<{ order: OrderRecord; email: string; name: string; weddingTitle: string | null } | undefined> {
    const [row] = await this.db
      .select({ order: orders, email: users.email, name: users.name, weddingTitle: weddings.title })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .leftJoin(weddings, eq(weddings.id, orders.weddingId))
      .where(eq(orders.code, code))
      .limit(1);
    return row;
  }

  async findByCode(code: string): Promise<OrderRecord | undefined> {
    const [row] = await this.db.select().from(orders).where(eq(orders.code, code)).limit(1);
    return row;
  }

  async create(order: NewOrder): Promise<OrderRecord> {
    const [row] = await this.db.insert(orders).values(order).returning();
    return row!;
  }

  async setCheckout(id: string, snapToken: string, snapRedirectUrl: string): Promise<void> {
    await this.db.update(orders).set({ snapToken, snapRedirectUrl }).where(eq(orders.id, id));
  }

  /** Moves an order that is still pending to a closed state; paid orders are never touched here. */
  async close(code: string, status: Exclude<OrderStatus, 'pending' | 'paid'>, facts?: PaymentFacts): Promise<void> {
    await this.db
      .update(orders)
      .set({ status, ...(facts && { paymentType: facts.paymentType, providerTransactionId: facts.transactionId }) })
      .where(and(eq(orders.code, code), eq(orders.status, 'pending')));
  }

  /** Paid → refunded (the plan stays: refunds are handled by hand and the plan removed by hand). */
  async markRefunded(code: string): Promise<void> {
    await this.db.update(orders).set({ status: 'refunded' }).where(and(eq(orders.code, code), eq(orders.status, 'paid')));
  }

  /**
   * Marks the order paid and gives the wedding what it bought, in one transaction. Returns false
   * when the order was already paid (a repeated notification), so nothing is given twice.
   * A late payment for an order we had expired still counts: the buyer paid.
   */
  async applyPayment(code: string, facts: PaymentFacts): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.code, code)).for('update').limit(1);
      if (!order || order.status === 'paid' || order.status === 'refunded') return false;
      await tx
        .update(orders)
        .set({ status: 'paid', paidAt: new Date(), paymentType: facts.paymentType, providerTransactionId: facts.transactionId })
        .where(eq(orders.id, order.id));
      if (!order.weddingId) return true;

      const [wedding] = await tx
        .select({ plan: weddings.plan })
        .from(weddings)
        .where(eq(weddings.id, order.weddingId))
        .for('update')
        .limit(1);
      if (!wedding) return true;

      let plan: WeddingPlan | null = wedding.plan;
      let keepForever: boolean | undefined;
      let extraYears = 0;
      let corrections = 0;
      for (const item of order.items) {
        const [kind, id] = item.sku.split(':') as [string, string];
        if (kind === 'plan' || kind === 'upgrade') {
          // Two paid orders in any order must end at the bigger plan.
          if (planRank(id as WeddingPlan) > planRank(plan)) plan = id as WeddingPlan;
        } else if (id === 'keep-forever') keepForever = true;
        else if (id === 'extend-year') extraYears += 1;
        else if (id === 'identity-correction') corrections += 1;
      }
      await tx
        .update(weddings)
        .set({
          plan,
          ...(keepForever && { keepForever }),
          extraYears: sql`${weddings.extraYears} + ${extraYears}`,
          identityCorrectionsLeft: sql`${weddings.identityCorrectionsLeft} + ${corrections}`,
        })
        .where(eq(weddings.id, order.weddingId));
      return true;
    });
  }

  async logNotification(entry: {
    orderCode: string;
    provider: string;
    providerStatus: string;
    signatureOk: boolean;
    payload: unknown;
  }): Promise<void> {
    await this.db.insert(paymentNotifications).values(entry);
  }
}
