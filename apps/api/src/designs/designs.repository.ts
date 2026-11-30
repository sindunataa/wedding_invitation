import { Inject, Injectable } from '@nestjs/common';
import type { DesignDocument } from '@wedding/design-schema';
import type { DesignVersionKind } from '@wedding/types';
import { and, count, desc, eq, getTableColumns, notInArray, sql } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import {
  type DesignDocumentRecord,
  designDocuments,
  type DesignVersionRecord,
  designVersions,
} from '../database/schema';

export type DesignVersionSummary = Omit<DesignVersionRecord, 'document'>;

@Injectable()
export class DesignsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findByWedding(weddingId: string): Promise<DesignDocumentRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(designDocuments)
      .where(eq(designDocuments.weddingId, weddingId))
      .limit(1);
    return row;
  }

  /** Creates the wedding's design unless it already exists (concurrent first loads are safe). */
  async createIfMissing(
    weddingId: string,
    document: DesignDocument,
    schemaVersion: number,
  ): Promise<DesignDocumentRecord> {
    await this.db
      .insert(designDocuments)
      .values({ weddingId, document, schemaVersion })
      .onConflictDoNothing({ target: designDocuments.weddingId });
    const row = await this.findByWedding(weddingId);
    if (!row) {
      throw new Error(`design for wedding ${weddingId} vanished right after insert`);
    }
    return row;
  }

  /**
   * Optimistic save: writes only if the stored revision is still `expectedRevision`.
   * Returns the new revision, or undefined when someone saved in between.
   */
  async saveIfRevision(
    id: string,
    expectedRevision: number,
    document: DesignDocument,
    schemaVersion: number,
  ): Promise<{ revision: number; updatedAt: Date } | undefined> {
    const [row] = await this.db
      .update(designDocuments)
      .set({
        document,
        schemaVersion,
        revision: sql`${designDocuments.revision} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(designDocuments.id, id), eq(designDocuments.revision, expectedRevision)))
      .returning({ revision: designDocuments.revision, updatedAt: designDocuments.updatedAt });
    return row;
  }

  async latestVersionAt(documentId: string): Promise<Date | undefined> {
    const [row] = await this.db
      .select({ createdAt: designVersions.createdAt })
      .from(designVersions)
      .where(eq(designVersions.documentId, documentId))
      .orderBy(desc(designVersions.createdAt))
      .limit(1);
    return row?.createdAt;
  }

  async createVersion(data: {
    documentId: string;
    revision: number;
    kind: DesignVersionKind;
    label: string | null;
    document: DesignDocument;
    sizeBytes: number;
  }): Promise<DesignVersionSummary> {
    const { document: _document, ...columns } = getTableColumns(designVersions);
    const [row] = await this.db.insert(designVersions).values(data).returning(columns);
    return row!;
  }

  listVersions(documentId: string): Promise<DesignVersionSummary[]> {
    const { document: _document, ...columns } = getTableColumns(designVersions);
    return this.db
      .select(columns)
      .from(designVersions)
      .where(eq(designVersions.documentId, documentId))
      .orderBy(desc(designVersions.createdAt));
  }

  async findVersion(documentId: string, versionId: string): Promise<DesignVersionRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(designVersions)
      .where(and(eq(designVersions.documentId, documentId), eq(designVersions.id, versionId)))
      .limit(1);
    return row;
  }

  async countVersions(documentId: string, kind: DesignVersionKind): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(designVersions)
      .where(and(eq(designVersions.documentId, documentId), eq(designVersions.kind, kind)));
    return row?.n ?? 0;
  }

  /** Keeps only the newest `keep` automatic snapshots. Manual ones are never pruned. */
  async pruneAutoVersions(documentId: string, keep: number): Promise<void> {
    const newest = this.db
      .select({ id: designVersions.id })
      .from(designVersions)
      .where(and(eq(designVersions.documentId, documentId), eq(designVersions.kind, 'auto')))
      .orderBy(desc(designVersions.createdAt))
      .limit(keep);
    await this.db
      .delete(designVersions)
      .where(
        and(
          eq(designVersions.documentId, documentId),
          eq(designVersions.kind, 'auto'),
          notInArray(designVersions.id, newest),
        ),
      );
  }
}
