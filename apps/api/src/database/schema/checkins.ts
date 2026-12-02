import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { guests } from './guests';
import { users } from './users';
import { weddings } from './weddings';

/**
 * "Penerima tamu" links: the couple shares /penerima/<token> plus a PIN with the ushers. Only the
 * SHA-256 of the token and the argon2 hash of the PIN are stored.
 */
export const usherAccesses = pgTable(
  'usher_accesses',
  {
    id: uuid().primaryKey().defaultRandom(),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    label: text().notNull(),
    tokenHash: text().notNull(),
    pinHash: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    revokedAt: timestamp({ withTimezone: true }),
    lastUsedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('usher_accesses_token_hash_unique').on(t.tokenHash), index('usher_accesses_wedding_id_idx').on(t.weddingId)],
);

/** An usher's phone after entering the PIN (cookie wi_usher holds the token; the id is its hash). */
export const usherSessions = pgTable(
  'usher_sessions',
  {
    id: text().primaryKey(),
    usherAccessId: uuid()
      .notNull()
      .references(() => usherAccesses.id, { onDelete: 'cascade' }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    userAgent: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('usher_sessions_usher_access_id_idx').on(t.usherAccessId), index('usher_sessions_expires_at_idx').on(t.expiresAt)],
);

export const checkinMethod = pgEnum('checkin_method', ['qr', 'search', 'walk_in']);

/** One row per guest who arrived; checking in again changes nothing. */
export const guestCheckins = pgTable(
  'guest_checkins',
  {
    guestId: uuid()
      .primaryKey()
      .references(() => guests.id, { onDelete: 'cascade' }),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    /** People who actually came (the usher may correct the RSVP number). */
    pax: integer().notNull(),
    method: checkinMethod().notNull(),
    /** The usher link used, or null when the couple checked the guest in (or the link was deleted). */
    usherAccessId: uuid().references(() => usherAccesses.id, { onDelete: 'set null' }),
    /** The couple's account when they checked the guest in from the dashboard. */
    checkedInBy: uuid().references(() => users.id, { onDelete: 'set null' }),
    note: text(),
    /** Souvenirs handed to this guest and envelopes ("angpao") received from them. */
    souvenirQty: integer().notNull().default(0),
    angpaoQty: integer().notNull().default(0),
    /** Physical gift or anything the desk wants to remember ("kado: rice cooker"). */
    giftNote: text(),
    /** Id made by the usher's phone: a request resent from its offline queue is applied once. */
    clientRef: uuid(),
    /** When the usher scanned, by the device clock (queued scans arrive later). */
    checkedInAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('guest_checkins_wedding_time_idx').on(t.weddingId, t.checkedInAt),
    uniqueIndex('guest_checkins_client_ref_unique').on(t.clientRef),
    check('guest_checkins_pax_check', sql`${t.pax} BETWEEN 1 AND 50`),
    check('guest_checkins_souvenir_qty_check', sql`${t.souvenirQty} BETWEEN 0 AND 50`),
    check('guest_checkins_angpao_qty_check', sql`${t.angpaoQty} BETWEEN 0 AND 50`),
  ],
);

/** Per-wedding desk settings (souvenirs, envelopes) and the welcome screen ("Layar Sapa") link. */
export const checkinSettings = pgTable(
  'checkin_settings',
  {
    weddingId: uuid()
      .primaryKey()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    souvenirEnabled: boolean().notNull().default(false),
    souvenirAuto: boolean().notNull().default(true),
    souvenirStock: integer(),
    angpaoEnabled: boolean().notNull().default(false),
    welcomeText: text(),
    /** SHA-256 of the welcome screen link token; null = no screen link. */
    screenTokenHash: text(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('checkin_settings_screen_token_hash_unique').on(t.screenTokenHash),
    check('checkin_settings_souvenir_stock_check', sql`${t.souvenirStock} >= 0`),
  ],
);

export type UsherAccessRecord = typeof usherAccesses.$inferSelect;
export type UsherSessionRecord = typeof usherSessions.$inferSelect;
export type GuestCheckinRecord = typeof guestCheckins.$inferSelect;
export type CheckinSettingsRecord = typeof checkinSettings.$inferSelect;
