import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { weddings } from './weddings';

/** Invited guests; each has a secret token for the personal link /<slug>?g=<token>. */
export const guests = pgTable(
  'guests',
  {
    id: uuid().primaryKey().defaultRandom(),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    phone: text(),
    groupName: text(),
    /** Seats the invitation covers (incl. the guest). */
    maxPax: integer().notNull().default(2),
    token: text().notNull(),
    /** Shown as a QR on the personal invitation; ushers scan it at the venue. Separate from `token`. */
    checkinCode: text().notNull(),
    /** First time the personal link was opened in a browser (not by link previews). */
    openedAt: timestamp({ withTimezone: true }),
    openCount: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('guests_token_unique').on(t.token),
    uniqueIndex('guests_checkin_code_unique').on(t.checkinCode),
    index('guests_wedding_id_idx').on(t.weddingId),
  ],
);

export const rsvpStatus = pgEnum('rsvp_status', ['attending', 'not_attending', 'maybe']);

/** One answer per guest; answering again replaces it. */
export const rsvps = pgTable('rsvps', {
  guestId: uuid()
    .primaryKey()
    .references(() => guests.id, { onDelete: 'cascade' }),
  status: rsvpStatus().notNull(),
  pax: integer().notNull(),
  note: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export type GuestRecord = typeof guests.$inferSelect;
export type RsvpRecord = typeof rsvps.$inferSelect;
