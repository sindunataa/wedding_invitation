import type { DesignDocument } from '@wedding/design-schema';
import { z } from 'zod';
import type { ApiErrorResponse } from './index';

/** Saved designs are capped so one invitation cannot bloat the database or the editor. */
export const MAX_DESIGN_BYTES = 1_000_000;

/**
 * PUT /weddings/:id/design. `document` is validated by @wedding/design-schema on the server
 * (with exact paths in the errors); here it is only required to be present.
 */
export const saveDesignSchema = z.object({
  /** The revision the client started from; a different server revision means a conflict. */
  revision: z.number({ error: 'Revisi wajib diisi' }).int().min(0),
  document: z.unknown(),
});

export const createDesignVersionSchema = z.object({
  label: z
    .string()
    .trim()
    .max(80, 'Nama versi maksimal 80 karakter')
    .nullish()
    .transform((v) => v || null),
});

export type SaveDesignRequest = { revision: number; document: DesignDocument };
export type CreateDesignVersionRequest = z.input<typeof createDesignVersionSchema>;
export type CreateDesignVersionInput = z.output<typeof createDesignVersionSchema>;

export interface DesignDto {
  weddingId: string;
  /** Increases by one on every save. */
  revision: number;
  document: DesignDocument;
  updatedAt: string;
}

export interface DesignResponse {
  design: DesignDto;
}

export interface SaveDesignResponse {
  revision: number;
  updatedAt: string;
  /** True when this save also stored an automatic version snapshot. */
  autoVersionCreated: boolean;
}

/** 409 body when the design changed elsewhere (another tab or device) since it was loaded. */
export interface DesignConflictResponse extends ApiErrorResponse {
  currentRevision: number;
}

export type DesignVersionKind = 'auto' | 'manual';

export interface DesignVersionDto {
  id: string;
  /** Revision of the design when the snapshot was taken. */
  revision: number;
  kind: DesignVersionKind;
  label: string | null;
  sizeBytes: number;
  createdAt: string;
}

export interface DesignVersionListResponse {
  versions: DesignVersionDto[];
}

export interface DesignVersionResponse {
  version: DesignVersionDto;
}

export interface DesignVersionDetailResponse {
  version: DesignVersionDto;
  document: DesignDocument;
}
