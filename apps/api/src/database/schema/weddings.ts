import {
  date,
  index,
  integer,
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
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex('weddings_slug_unique').on(t.slug), index('weddings_owner_id_idx').on(t.ownerId)],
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
