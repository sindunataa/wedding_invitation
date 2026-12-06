import type { IdentitySnapshot } from '@wedding/types';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users';

export const weddingStatus = pgEnum('wedding_status', ['draft', 'published']);
export const partnerRole = pgEnum('partner_role', ['groom', 'bride']);
export const weddingPlan = pgEnum('wedding_plan', ['basic', 'premium', 'exclusive']);

export const weddings = pgTable(
  'weddings',
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Public address: example.com/<slug>. Unique across all weddings. */
    slug: text().notNull(),
    title: text().notNull(),
    status: weddingStatus().notNull().default('draft'),
    /** IANA zone of the event times (Asia/Jakarta, Asia/Makassar, Asia/Jayapura). */
    timezone: text().notNull().default('Asia/Jakarta'),
    publishedAt: timestamp({ withTimezone: true }),
    /** Paid plan; null = not paid yet (design and preview only, cannot be published). */
    plan: weddingPlan(),
    /** Add-on "Simpan Selamanya": after the active period the invitation becomes an archive. */
    keepForever: boolean().notNull().default(false),
    /** Bought "Perpanjang 1 tahun" add-ons, added to the plan's active period. */
    extraYears: integer().notNull().default(0),
    /** Changes left to the couple's names / event date once paid (1 free, more can be bought). */
    identityCorrectionsLeft: integer().notNull().default(1),
    /**
     * Names and event dates as locked by the plan (see checkIdentity). Taken on the first edit
     * after payment, from the data as it was paid for; null = not taken yet.
     */
    identityLock: jsonb().$type<IdentitySnapshot>(),
    /** Shareable watermarked preview link (/pratinjau/<token>) and when it stops working. */
    previewToken: text(),
    previewExpiresAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('weddings_slug_unique').on(t.slug),
    uniqueIndex('weddings_preview_token_unique').on(t.previewToken),
    index('weddings_owner_id_idx').on(t.ownerId),
    check('weddings_extra_years_check', sql`${t.extraYears} >= 0`),
    check('weddings_identity_corrections_left_check', sql`${t.identityCorrectionsLeft} >= 0`),
  ],
);

/** Exactly two rows per wedding: groom and bride. */
export const weddingCouples = pgTable(
  'wedding_couples',
  {
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    role: partnerRole().notNull(),
    fullName: text(),
    nickname: text().notNull(),
    fatherName: text(),
    motherName: text(),
    childOrder: text(),
    instagram: text(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.weddingId, t.role] })],
);

export const weddingEvents = pgTable(
  'wedding_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    sortOrder: integer().notNull(),
    /** akad | pemberkatan | resepsi | ngunduh-mantu | lainnya (validated by the API). */
    kind: text().notNull(),
    name: text().notNull(),
    /** Local calendar date and wall-clock times in the wedding's time zone. */
    date: date({ mode: 'string' }).notNull(),
    startTime: time().notNull(),
    endTime: time(),
    venueName: text().notNull(),
    address: text(),
    mapsUrl: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('wedding_events_wedding_id_sort_idx').on(t.weddingId, t.sortOrder)],
);

export type WeddingRecord = typeof weddings.$inferSelect;
export type WeddingCoupleRecord = typeof weddingCouples.$inferSelect;
export type WeddingEventRecord = typeof weddingEvents.$inferSelect;
