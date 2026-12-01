import type { DesignDocument, Theme } from '@wedding/design-schema';
import { z } from 'zod';

export interface TemplateVariantDto {
  id: string;
  name: string;
  theme: Theme;
}

export interface TemplateSummaryDto {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  description: string;
  tags: string[];
  variants: TemplateVariantDto[];
  /** First section only (in the first variant), for gallery thumbnails. Swap `theme` per variant. */
  preview: DesignDocument;
  favorite: boolean;
}

export interface TemplateListResponse {
  templates: TemplateSummaryDto[];
  categories: Array<{ id: string; label: string }>;
}

export interface TemplateDetailResponse {
  template: TemplateSummaryDto;
  variantId: string;
  /** The full template in the requested variant. */
  document: DesignDocument;
}

/** POST /weddings/:id/design/apply-template */
export const applyTemplateSchema = z.object({
  templateId: z.string({ error: 'Template wajib dipilih' }).min(1).max(64),
  variantId: z
    .string()
    .max(64)
    .nullish()
    .transform((v) => v || null),
  /** Keep added sections and widgets (and only recolour when the template stays the same). */
  keepContent: z.boolean().default(true),
});
export type ApplyTemplateRequest = z.input<typeof applyTemplateSchema>;
export type ApplyTemplateInput = z.output<typeof applyTemplateSchema>;
