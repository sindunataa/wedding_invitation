import type { DesignDto, DesignVersionDto, DesignVersionKind } from '@wedding/types';
import type { DesignDocumentRecord } from '../database/schema';
import type { DesignVersionSummary } from './designs.repository';

export function toDesignDto(record: DesignDocumentRecord): DesignDto {
  return {
    weddingId: record.weddingId,
    revision: record.revision,
    document: record.document,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toVersionDto(version: DesignVersionSummary): DesignVersionDto {
  return {
    id: version.id,
    revision: version.revision,
    kind: version.kind as DesignVersionKind,
    label: version.label,
    sizeBytes: version.sizeBytes,
    createdAt: version.createdAt.toISOString(),
  };
}
