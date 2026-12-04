import { z } from 'zod';
import { assetRefSchema } from './primitives';
import { sectionSchema } from './section';
import { themeSchema } from './theme';

export const DESIGN_SCHEMA_VERSION = 1 as const;
export const DEFAULT_CANVAS_WIDTH = 1080;

export const DEFAULT_OPENING_BUTTON = 'Buka Undangan';

/** The opening screen guests see first: the cover with a button that opens the invitation. */
export const openingSchema = z.object({
  enabled: z.boolean().default(true),
  /** Blank = the default text (so the editor can keep an empty field while typing). */
  buttonText: z.string().max(40).default(DEFAULT_OPENING_BUTTON),
});
export type Opening = z.infer<typeof openingSchema>;

export const PRESENTATION_MODES = ['scroll', 'slides', 'horizontal'] as const;
export const DESKTOP_LAYOUTS = ['center', 'split', 'full'] as const;

/**
 * How guests move through the invitation: scrolling, one section per screen ("slides", snapping
 * page by page), or "horizontal": guests still scroll down, but the sections slide in from the
 * right (a section taller than the screen scrolls down first). On wide screens the invitation sits in the centre, on the right of a large
 * photo or video panel ("split"), or fills the screen ("full"): section backgrounds and elements marked
 * `bleed` reach the screen edges while the rest stays in a column as tall as the screen.
 */
export const presentationSchema = z.object({
  mode: z.enum(PRESENTATION_MODES).default('scroll'),
  desktop: z.enum(DESKTOP_LAYOUTS).default('center'),
  /** Photo or video for the split layout's panel; missing = the cover's background. */
  sideMedia: assetRefSchema.optional(),
  /** A floating menu to jump between sections. */
  menu: z.boolean().default(true),
});
export type Presentation = z.infer<typeof presentationSchema>;
export type PresentationInput = z.input<typeof presentationSchema>;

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
    /** Opening screen settings; missing = shown, with the default button text (see openingOf). */
    opening: openingSchema.optional(),
    /** Scroll, slides or sideways; centre, split or full-screen desktop layout; missing = scroll + centre. */
    presentation: presentationSchema.optional(),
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

/** Presentation settings with their defaults (designs saved before they existed scroll, centred). */
export function presentationOf(doc: Pick<DesignDocument, 'presentation'>): Presentation {
  return {
    mode: doc.presentation?.mode ?? 'scroll',
    desktop: doc.presentation?.desktop ?? 'center',
    sideMedia: doc.presentation?.sideMedia,
    menu: doc.presentation?.menu ?? true,
  };
}

/** The opening screen settings of a design (on by default, also for designs saved before it existed). */
export function openingOf(doc: Pick<DesignDocument, 'opening'>): Opening {
  return { enabled: doc.opening?.enabled ?? true, buttonText: doc.opening?.buttonText.trim() || DEFAULT_OPENING_BUTTON };
}
