import type { OrderItem } from '@wedding/types';
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './users';
import { weddings } from './weddings';

export const orderStatus = pgEnum('order_status', ['pending', 'paid', 'expired', 'failed', 'refunded']);

/**
 * One checkout. Prices and items are copied when the order is made, so later price changes do not
 * touch it. Kept when the wedding or account is deleted (money records).
 */
export const orders = pgTable(
  'orders',
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Sent to the payment gateway as its order id, e.g. UND-7K3P9Q2M. */
    code: text().notNull(),
    weddingId: uuid().references(() => weddings.id, { onDelete: 'set null' }),
    userId: uuid().references(() => users.id, { onDelete: 'set null' }),
    status: orderStatus().notNull().default('pending'),
    /** Rupiah, no decimals. */
    amount: integer().notNull(),
    items: jsonb().$type<OrderItem[]>().notNull(),
    provider: text().notNull().default('midtrans'),
    snapToken: text(),
    snapRedirectUrl: text(),
    providerTransactionId: text(),
    /** qris, bank_transfer, gopay, ... (from the notification). */
    paymentType: text(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    paidAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('orders_code_unique').on(t.code),
    index('orders_wedding_id_idx').on(t.weddingId),
    index('orders_user_id_idx').on(t.userId),
    /** At most one open bill per wedding: a new checkout expires the old one first. */
    uniqueIndex('orders_one_pending_per_wedding').on(t.weddingId).where(sql`${t.status} = 'pending'`),
    check('orders_amount_check', sql`${t.amount} > 0`),
  ],
);

/** Every gateway notification as received (audit trail; signature checked or not). */
export const paymentNotifications = pgTable(
  'payment_notifications',
  {
    id: uuid().primaryKey().defaultRandom(),
    orderCode: text().notNull(),
    provider: text().notNull().default('midtrans'),
    /** Midtrans transaction_status: pending, settlement, capture, expire, cancel, deny, refund, ... */
    providerStatus: text().notNull(),
    signatureOk: boolean().notNull(),
    payload: jsonb().notNull(),
    receivedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('payment_notifications_order_code_idx').on(t.orderCode)],
);

export type OrderRecord = typeof orders.$inferSelect;
