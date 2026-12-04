import {
  type Animation,
  type ColorValue,
  type DesignElementInput,
  type DesignSectionInput,
  findOrnament,
  type SectionKind,
  type TextStyle,
} from '@wedding/design-schema';

/** Templates are drawn on the standard 1080-unit wide canvas. */
export const W = 1080;

/** x that centres a box of width `w`. */
export const cx = (w: number) => Math.round((W - w) / 2);

/** Same factor the canvas uses for text lines (see the renderer). */
const LINE_FACTOR = 1.13;

export interface Extra {
  name?: string;
  rotation?: number;
  opacity?: number;
  animation?: Animation;
  parallax?: number;
  /** Reaches the screen edges in the full-screen desktop layout (see the element schema). */
  bleed?: boolean;
}

export function anim(
  type: Animation['type'],
  duration = 900,
  delay = 0,
  easing: Animation['easing'] = 'ease-out',
): Animation {
  return { type, duration, delay, easing };
}

type Box = { x: number; y: number; w: number; h?: number };
type StyleInput = Partial<TextStyle> & { fontSize: number };

/**
 * A text element. Height defaults to the measured height of its lines, which the editor
 * re-measures anyway; placeholders like {{couple.groom.nickname}} are filled at render time.
 */
export function text(id: string, box: Box, content: string, style: StyleInput, extra: Extra = {}): DesignElementInput {
  const lines = content.split('\n').length;
  const height = box.h ?? Math.round(style.fontSize * (style.lineHeight ?? 1.2) * LINE_FACTOR * lines);
  return {
    id,
    type: 'text',
    x: box.x,
    y: box.y,
    width: box.w,
    height,
    content,
    style: { textAlign: 'center', ...style },
    ...extra,
  };
}

interface ShapeOptions extends Extra {
  fill?: ColorValue;
  stroke?: { color: ColorValue; width: number; style?: 'solid' | 'dashed' | 'dotted' };
  radius?: number;
}

function shape(
  id: string,
  kind: 'rect' | 'ellipse',
  box: Required<Box>,
  { fill, stroke, radius, ...extra }: ShapeOptions,
): DesignElementInput {
  return {
    id,
    type: 'shape',
    shape: kind,
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    fill,
    stroke,
    borderRadius: radius ?? 0,
    ...extra,
  };
}

export const rect = (id: string, box: Required<Box>, options: ShapeOptions = {}) => shape(id, 'rect', box, options);
export const ellipse = (id: string, box: Required<Box>, options: ShapeOptions = {}) =>
  shape(id, 'ellipse', box, options);

/** A diamond ("wajik"): a square turned 45°. `size` is the square's side. */
export const diamond = (id: string, centerX: number, centerY: number, size: number, options: ShapeOptions = {}) =>
  shape(id, 'rect', { x: centerX - size / 2, y: centerY - size / 2, w: size, h: size }, { rotation: 45, ...options });

/** A horizontal line; use `rect` with a thin width for vertical lines. */
export function line(
  id: string,
  box: { x: number; y: number; w: number },
  color: ColorValue,
  thickness = 2,
  extra: Extra = {},
): DesignElementInput {
  return {
    id,
    type: 'shape',
    shape: 'line',
    x: box.x,
    y: box.y,
    width: box.w,
    height: thickness,
    stroke: { color, width: thickness },
    ...extra,
  };
}

/**
 * A built-in ornament (see ORNAMENTS in @wedding/design-schema) as an image element. The height
 * follows the ornament's proportions unless given.
 */
export function orn(id: string, ornament: string, box: Box, extra: Extra = {}): DesignElementInput {
  const info = findOrnament(ornament);
  if (!info) throw new Error(`Unknown ornament ${ornament}`);
  return {
    id,
    type: 'image',
    name: extra.name ?? info.name,
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h ?? Math.round((box.w * info.height) / info.width),
    src: `ornament:${ornament}`,
    alt: '',
    fit: 'contain',
    ...extra,
  };
}

/** A photo slot showing the "foto" ornament until the couple picks a photo in the Media tab. */
export function photo(id: string, box: Required<Box>, radius: number, extra: Extra = {}): DesignElementInput {
  return {
    id,
    type: 'image',
    name: extra.name ?? 'Foto (ganti dari tab Media)',
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    src: 'ornament:foto',
    alt: '',
    fit: 'cover',
    borderRadius: radius,
    ...extra,
  };
}

export function section(
  id: string,
  kind: SectionKind,
  height: number,
  elements: DesignElementInput[],
  background: ColorValue = '$background',
): DesignSectionInput {
  return { id, kind, height, background: { color: background }, elements };
}
