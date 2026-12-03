import { z } from 'zod';
import { elementSchema } from './elements';
import { assetRefSchema, colorValueSchema, idSchema } from './primitives';

/**
 * What a section is about. Data-driven sections (gallery, rsvp, wishes, ...) will get dedicated
 * widget elements in later phases; for now every kind holds free-form elements.
 */
export const SECTION_KINDS = [
  'cover',
  'opening',
  'couple',
  'event',
  'countdown',
  'story',
  'gallery',
  'rsvp',
  'wishes',
  'gift',
  'closing',
  'custom',
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

export const sectionBackgroundSchema = z.object({
  color: colorValueSchema.optional(),
  image: assetRefSchema.optional(),
  imageFit: z.enum(['cover', 'contain', 'repeat']).default('cover'),
  /**
   * Uploaded video playing behind the section (muted, looping, only while on screen). The image,
   * when set, is shown until the video plays and wherever video cannot play.
   */
  video: assetRefSchema.optional(),
  overlay: z
    .object({
      color: colorValueSchema,
      opacity: z.number().min(0).max(1),
    })
    .optional(),
});

export const sectionSchema = z.object({
  id: idSchema,
  kind: z.enum(SECTION_KINDS),
  name: z.string().max(100).optional(),
  /** Design units. Sections stack vertically; each one has its own height. */
  height: z.number().positive().max(20_000),
  background: sectionBackgroundSchema.default({ imageFit: 'cover' }),
  hidden: z.boolean().default(false),
  /** Array order is layer order: later elements are drawn on top. */
  elements: z.array(elementSchema).max(500).default([]),
});

export type SectionBackground = z.infer<typeof sectionBackgroundSchema>;
export type DesignSection = z.infer<typeof sectionSchema>;
export type DesignSectionInput = z.input<typeof sectionSchema>;
