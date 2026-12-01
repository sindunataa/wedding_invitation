import { z } from 'zod';
import { animationSchema, assetRefSchema, colorValueSchema, fontValueSchema, idSchema } from './primitives';

/**
 * Geometry is in design units relative to the section's top-left corner.
 * The section is `canvas.width` units wide (1080 by default); the renderer scales it to the screen.
 */
const elementBase = {
  id: idSchema,
  /** Optional label shown in the layers panel. */
  name: z.string().max(100).optional(),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  /** Degrees, clockwise. */
  rotation: z.number().min(-360).max(360).default(0),
  opacity: z.number().min(0).max(1).default(1),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
  animation: animationSchema.optional(),
  /**
   * Scroll parallax on the public invitation: -1..1. Positive moves slower than the page (stays
   * behind), negative faster. 0 or missing = none. The editor canvas ignores it.
   */
  parallax: z.number().min(-1).max(1).optional(),
};

export const textStyleSchema = z.object({
  fontFamily: fontValueSchema.default('$body'),
  fontSize: z.number().positive().max(1000),
  fontWeight: z.number().int().min(100).max(900).default(400),
  fontStyle: z.enum(['normal', 'italic']).default('normal'),
  color: colorValueSchema.default('$text'),
  textAlign: z.enum(['left', 'center', 'right', 'justify']).default('left'),
  /** Multiplier of fontSize. */
  lineHeight: z.number().positive().max(10).default(1.2),
  /** Design units. */
  letterSpacing: z.number().min(-100).max(100).default(0),
  textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).default('none'),
});
export type TextStyle = z.infer<typeof textStyleSchema>;

export const textElementSchema = z.object({
  ...elementBase,
  type: z.literal('text'),
  /**
   * Plain text. May contain placeholders such as "{{couple.groom.name}}" that the renderer fills
   * from wedding data, so one template works for any couple.
   */
  content: z.string().max(5000),
  style: textStyleSchema,
});

/** Crop rectangle as fractions (0..1) of the source image. */
export const cropSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1),
  })
  .refine((c) => c.x + c.width <= 1 + 1e-9 && c.y + c.height <= 1 + 1e-9, {
    message: 'Area potong harus berada di dalam gambar',
  });

export const imageElementSchema = z.object({
  ...elementBase,
  type: z.literal('image'),
  src: assetRefSchema,
  alt: z.string().max(300).default(''),
  fit: z.enum(['cover', 'contain', 'fill']).default('cover'),
  crop: cropSchema.optional(),
  borderRadius: z.number().min(0).default(0),
});

export const strokeSchema = z.object({
  color: colorValueSchema,
  width: z.number().min(0).max(200),
  style: z.enum(['solid', 'dashed', 'dotted']).default('solid'),
});

export const shapeElementSchema = z.object({
  ...elementBase,
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse', 'line']),
  fill: colorValueSchema.optional(),
  stroke: strokeSchema.optional(),
  /** Only used by "rect". */
  borderRadius: z.number().min(0).default(0),
});

export const elementSchema = z.discriminatedUnion('type', [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
]);

export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type DesignElement = z.infer<typeof elementSchema>;
export type DesignElementType = DesignElement['type'];
export type DesignElementInput = z.input<typeof elementSchema>;
