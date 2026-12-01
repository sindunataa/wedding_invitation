import { z } from 'zod';
import { sectionSchema } from './section';
import { themeSchema } from './theme';

export const DESIGN_SCHEMA_VERSION = 1 as const;
export const DEFAULT_CANVAS_WIDTH = 1080;

export const designDocumentSchema = z
  .object({
    version: z.literal(DESIGN_SCHEMA_VERSION),
    canvas: z
      .object({
        /** Width of every section in design units. Heights are per section. */
        width: z.number().int().min(320).max(4096).default(DEFAULT_CANVAS_WIDTH),
      })
      .default({ width: DEFAULT_CANVAS_WIDTH }),
    theme: themeSchema,
    sections: z.array(sectionSchema).min(1).max(50),
    /** The built-in template (and colour variant) this design was last based on. */
    source: z
      .object({
        templateId: z.string().min(1).max(64),
        variantId: z.string().min(1).max(64),
      })
      .optional(),
  })
  .superRefine((doc, ctx) => {
    // Ids must be unique across the whole document so the editor can address any node by id.
    const seen = new Map<string, string>();
    doc.sections.forEach((section, si) => {
      const sectionPath = `sections[${si}]`;
      if (seen.has(section.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['sections', si, 'id'],
          message: `id "${section.id}" dipakai dua kali (juga di ${seen.get(section.id)})`,
        });
      } else {
        seen.set(section.id, sectionPath);
      }
      section.elements.forEach((element, ei) => {
        const elementPath = `${sectionPath}.elements[${ei}]`;
        if (seen.has(element.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['sections', si, 'elements', ei, 'id'],
            message: `id "${element.id}" dipakai dua kali (juga di ${seen.get(element.id)})`,
          });
        } else {
          seen.set(element.id, elementPath);
        }
      });
    });
  });

/** A validated document with all defaults filled in. */
export type DesignDocument = z.infer<typeof designDocumentSchema>;
/** What callers may send: fields with defaults are optional. */
export type DesignDocumentInput = z.input<typeof designDocumentSchema>;

export interface DesignIssue {
  /** Dotted path, e.g. "sections.0.elements.2.style.color". */
  path: string;
  message: string;
}

export type ParseDesignResult =
  | { success: true; data: DesignDocument }
  | { success: false; issues: DesignIssue[] };

/** Validates unknown input (API body, stored JSON, AI output) without throwing. */
export function parseDesign(input: unknown): ParseDesignResult {
  const result = designDocumentSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    })),
  };
}
