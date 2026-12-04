import { type DesignDocument, designDocumentSchema } from '@wedding/design-schema';
import { bingkai } from './bingkai';
import { bohemia } from './bohemia';
import { brutalism } from './brutalism';
import { gelora } from './gelora';
import { inai } from './inai';
import { jawa } from './jawa';
import { kencana } from './kencana';
import { kisah } from './kisah';
import { laras } from './laras';
import { lensa } from './lensa';
import { minimalis } from './minimalis';
import { rebah } from './rebah';
import { sakinah } from './sakinah';
import { sinema } from './sinema';
import { tajuk } from './tajuk';
import { tamanSari } from './taman-sari';
import { tipografi } from './tipografi';
import { titik } from './titik';
import { wastra } from './wastra';
import type { TemplateCategory, TemplateDefinition, TemplateVariant } from './types';

/** Every built-in template, in gallery order. */
export const TEMPLATES: readonly TemplateDefinition[] = [tajuk, bingkai, titik, kisah, rebah, lensa, sinema, bohemia, gelora, wastra, sakinah, kencana, inai, tamanSari, laras, jawa, brutalism, minimalis, tipografi];

export function findTemplate(id: string): TemplateDefinition | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function findVariant(template: TemplateDefinition, variantId?: string | null): TemplateVariant | undefined {
  return variantId ? template.variants.find((v) => v.id === variantId) : template.variants[0];
}

/**
 * A fresh, validated Design JSON document for a template in one variant (first variant when none
 * is given). Every call returns new objects, so the caller may edit the result freely.
 */
export function buildTemplateDocument(template: TemplateDefinition, variantId?: string | null): DesignDocument {
  const variant = findVariant(template, variantId);
  if (!variant) {
    throw new Error(`Template ${template.id} has no variant ${variantId}`);
  }
  return designDocumentSchema.parse(
    JSON.parse(
      JSON.stringify({
        version: 1,
        canvas: { width: 1080 },
        theme: variant.theme,
        sections: template.sections,
        ...(template.presentation ? { presentation: template.presentation } : {}),
        source: { templateId: template.id, variantId: variant.id },
      }),
    ),
  );
}

/** Searches name, description and tags (case-insensitive), optionally within one category. */
export function searchTemplates(options: { query?: string; category?: TemplateCategory } = {}): TemplateDefinition[] {
  const q = options.query?.trim().toLowerCase();
  return TEMPLATES.filter((t) => {
    if (options.category && t.category !== options.category) return false;
    if (!q) return true;
    return [t.name, t.description, ...t.tags].some((s) => s.toLowerCase().includes(q));
  });
}
