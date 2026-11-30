import { z } from 'zod';
import {
  type ColorValue,
  type FontValue,
  hexColorSchema,
  type ThemeColorToken,
  type ThemeFontToken,
} from './primitives';

export const themeSchema = z.object({
  colors: z.object({
    primary: hexColorSchema,
    secondary: hexColorSchema,
    accent: hexColorSchema,
    background: hexColorSchema,
    surface: hexColorSchema,
    text: hexColorSchema,
    muted: hexColorSchema,
  }),
  fonts: z.object({
    heading: z.string().min(1).max(100),
    body: z.string().min(1).max(100),
    script: z.string().min(1).max(100),
  }),
});
export type Theme = z.infer<typeof themeSchema>;

/** Turns "$primary" into the theme's hex value; literal hex values pass through unchanged. */
export function resolveColor(value: ColorValue, theme: Theme): string {
  if (value.startsWith('$')) {
    return theme.colors[value.slice(1) as ThemeColorToken];
  }
  return value;
}

/** Turns "$heading" into the theme's font family; literal family names pass through unchanged. */
export function resolveFont(value: FontValue, theme: Theme): string {
  if (value.startsWith('$')) {
    return theme.fonts[value.slice(1) as ThemeFontToken];
  }
  return value;
}
