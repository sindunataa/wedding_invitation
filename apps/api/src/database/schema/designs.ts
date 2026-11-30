import type { DesignDocument } from '@wedding/design-schema';
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { weddings } from './weddings';

/** The editable design of a wedding (one per wedding). */
export const designDocuments = pgTable(
  'design_documents',
  {
    id: uuid().primaryKey().defaultRandom(),
    weddingId: uuid()
      .notNull()
      .references(() => weddings.id, { onDelete: 'cascade' }),
    /** Validated Design JSON (see @wedding/design-schema). */
    document: jsonb().$type<DesignDocument>().notNull(),
    /** Design JSON `version` of `document`, so old documents can be migrated later. */
    schemaVersion: integer().notNull(),
    /** +1 on every save; used to detect edits from another tab or device. */
    revision: integer().notNull().default(1),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('design_documents_wedding_id_unique').on(t.weddingId)],
);

export const designVersionKind = pgEnum('design_version_kind', ['auto', 'manual']);

/** Snapshots: manual ("Simpan versi") and automatic (at most every few minutes while editing). */
export const designVersions = pgTable(
  'design_versions',
  {
    id: uuid().primaryKey().defaultRandom(),
    documentId: uuid()
      .notNull()
      .references(() => designDocuments.id, { onDelete: 'cascade' }),
    revision: integer().notNull(),
    kind: designVersionKind().notNull(),
    label: text(),
    document: jsonb().$type<DesignDocument>().notNull(),
    sizeBytes: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('design_versions_document_created_idx').on(t.documentId, t.createdAt)],
);

export type DesignDocumentRecord = typeof designDocuments.$inferSelect;
export type DesignVersionRecord = typeof designVersions.$inferSelect;
