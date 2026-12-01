import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { weddings } from './weddings';

/** Guest messages left on a published invitation (text and/or a voice note or round video). */
export const weddingWishes = pgTable(
  'wedding_wishes',
  {
    id: uuid().primaryKey(),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    guestName: text().notNull(),
    message: text().notNull().default(''),
    /** none | audio | video */
    mediaKind: text().notNull().default('none'),
    mediaKey: text(),
    mediaMime: text(),
    mediaSize: integer(),
    /** As reported by the guest's recorder (capped by the widget's limit). */
    mediaDurationMs: integer(),
    /** Hidden by the couple: kept, but not shown to guests. */
    hidden: boolean().notNull().default(false),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('wedding_wishes_wedding_created_idx').on(t.weddingId, t.createdAt)],
);

export type WishRecord = typeof weddingWishes.$inferSelect;
