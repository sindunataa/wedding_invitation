import { boolean, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './users';

/**
 * Admin switch per built-in template. A template without a row is active, so new templates show up
 * without a migration. Inactive ones leave the gallery and cannot be applied; designs already based
 * on them keep rendering (the renderer does not need the template).
 */
export const templateSettings = pgTable('template_settings', {
  templateId: text().primaryKey(),
  isActive: boolean().notNull().default(true),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  /** The admin who last changed it (null for the seed rows or a deleted account). */
  updatedBy: uuid().references(() => users.id, { onDelete: 'set null' }),
});

export type TemplateSettingRecord = typeof templateSettings.$inferSelect;

/** Templates a user marked as favourite. Templates themselves are built in (@wedding/templates). */
export const templateFavorites = pgTable(
  'template_favorites',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    templateId: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.templateId] })],
);
