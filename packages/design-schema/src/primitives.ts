import { z } from 'zod';

/** Stable id for sections and elements (unique within one document). */
export const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'id hanya boleh berisi huruf, angka, "_" dan "-"');

export const hexColorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Warna harus berformat #rgb, #rgba, #rrggbb atau #rrggbbaa');

export const THEME_COLOR_TOKENS = [
  'primary',
  'secondary',
  'accent',
  'background',
  'surface',
  'text',
  'muted',
] as const;
export type ThemeColorToken = (typeof THEME_COLOR_TOKENS)[number];

/** Reference to a theme color, e.g. "$primary". Switching theme recolors every element that uses it. */
export const themeColorRefSchema = z.templateLiteral(['$', z.enum(THEME_COLOR_TOKENS)]);

/** A color is either a literal hex value or a theme token reference. */
export const colorValueSchema = z.union([hexColorSchema, themeColorRefSchema]);
export type ColorValue = z.infer<typeof colorValueSchema>;

export const THEME_FONT_TOKENS = ['heading', 'body', 'script'] as const;
export type ThemeFontToken = (typeof THEME_FONT_TOKENS)[number];

export const themeFontRefSchema = z.templateLiteral(['$', z.enum(THEME_FONT_TOKENS)]);

/** A font is either a family name ("Playfair Display") or a theme token reference ("$heading"). */
export const fontValueSchema = z.union([
  themeFontRefSchema,
  z
    .string()
    .min(1)
    .max(100)
    .regex(/^[^$]/, 'Nama font tidak boleh diawali "$" (khusus token tema)'),
]);
export type FontValue = z.infer<typeof fontValueSchema>;

/**
 * Asset reference: "asset:<id>" for files uploaded to our storage (resolved to a CDN URL by the
 * renderer), or an absolute https URL for external images.
 */
export const assetRefSchema = z.union([
  z.templateLiteral(['asset:', z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)]),
  z.url({ protocol: /^https$/ }),
]);
export type AssetRef = z.infer<typeof assetRefSchema>;

/** A built-in ornament drawn in the theme's colours ("ornament:janur-kiri"; see ornaments.ts). */
export const ornamentRefSchema = z.templateLiteral(['ornament:', z.string().regex(/^[a-z0-9-]{1,64}$/)]);
export type OrnamentRef = z.infer<typeof ornamentRefSchema>;

/** What an image element shows: an uploaded photo, an https URL or a built-in ornament. */
export const imageSrcSchema = z.union([assetRefSchema, ornamentRefSchema]);
export type ImageSrc = z.infer<typeof imageSrcSchema>;

export const ANIMATION_TYPES = [
  'none',
  'fade',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'zoom-in',
  'zoom-out',
  'rotate',
  /** Comes into focus from a blur. */
  'blur-in',
  /** Revealed bottom-to-top like a curtain. */
  'wipe-up',
  /** Text only: characters appear one after another. */
  'letters',
  /** Text only: one line that keeps running sideways without end; duration is one pass of the text. */
  'marquee',
] as const;

export const animationSchema = z.object({
  type: z.enum(ANIMATION_TYPES),
  /** Milliseconds. */
  duration: z.number().int().min(0).max(10_000).default(800),
  /** Milliseconds. */
  delay: z.number().int().min(0).max(10_000).default(0),
  easing: z.enum(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out']).default('ease-out'),
});
export type Animation = z.infer<typeof animationSchema>;
