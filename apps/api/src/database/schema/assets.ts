import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './users';
import { weddings } from './weddings';

/** Uploaded images of a wedding (stored as WebP + thumbnail in Storage). */
export const assets = pgTable(
  'assets',
  {
    id: uuid().primaryKey(),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    /** Who uploaded it (kept for when weddings get collaborators). */
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** image (stored as WebP + thumbnail) or audio (stored as uploaded). */
    kind: text().notNull().default('image'),
    originalName: text().notNull(),
    /** Stored format, e.g. image/webp or audio/mpeg. */
    mimeType: text().notNull(),
    /** 0 for audio. */
    width: integer().notNull(),
    height: integer().notNull(),
    /** Stored bytes of the image plus its thumbnail (counts toward the wedding quota). */
    sizeBytes: integer().notNull(),
    storageKey: text().notNull(),
    /** Images only. */
    thumbKey: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('assets_wedding_created_idx').on(t.weddingId, t.createdAt)],
);

export type AssetRecord = typeof assets.$inferSelect;
