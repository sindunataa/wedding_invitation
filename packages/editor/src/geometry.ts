/** Element geometry as stored in Design JSON: top-left corner, size, rotation about the centre. */
export interface Geometry {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees, clockwise, around the element's centre (same as CSS `rotate`). */
  rotation: number;
}

/** The same box described by its centre, which is how the canvas rotates objects. */
export interface CenterBox {
  cx: number;
  cy: number;
  width: number;
  height: number;
  angle: number;
}

export const MIN_ELEMENT_SIZE = 1;

/** Two decimals is far below a screen pixel and keeps the JSON short. */
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Maps any angle to (-180, 180]. */
export function normalizeAngle(angle: number): number {
  let a = angle % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  const r = round2(a);
  return r === 0 ? 0 : r; // never -0
}

export function toCenterBox(g: Geometry): CenterBox {
  return {
    cx: g.x + g.width / 2,
    cy: g.y + g.height / 2,
    width: g.width,
    height: g.height,
    angle: g.rotation,
  };
}

export function fromCenterBox(box: CenterBox): Geometry {
  const width = Math.max(MIN_ELEMENT_SIZE, round2(box.width));
  const height = Math.max(MIN_ELEMENT_SIZE, round2(box.height));
  return {
    x: round2(box.cx - width / 2),
    y: round2(box.cy - height / 2),
    width,
    height,
    rotation: normalizeAngle(box.angle),
  };
}

/** Font size after the user stretched a text box vertically by `scale`. */
export function scaledFontSize(fontSize: number, scale: number): number {
  return Math.min(1000, Math.max(1, round2(fontSize * scale)));
}

/**
 * How to draw an image of `imageW`×`imageH` into a `boxW`×`boxH` frame.
 * - cover: fill the frame, cropping the overflow equally on both sides
 * - contain: fit inside the frame, letterboxed
 * - fill: stretch
 * Returns the source rectangle to draw and the scale for each axis.
 */
export function fitImage(
  fit: 'cover' | 'contain' | 'fill',
  imageW: number,
  imageH: number,
  boxW: number,
  boxH: number,
): { cropX: number; cropY: number; cropW: number; cropH: number; scaleX: number; scaleY: number } {
  if (fit === 'fill') {
    return { cropX: 0, cropY: 0, cropW: imageW, cropH: imageH, scaleX: boxW / imageW, scaleY: boxH / imageH };
  }
  if (fit === 'contain') {
    const scale = Math.min(boxW / imageW, boxH / imageH);
    return { cropX: 0, cropY: 0, cropW: imageW, cropH: imageH, scaleX: scale, scaleY: scale };
  }
  const scale = Math.max(boxW / imageW, boxH / imageH);
  const cropW = boxW / scale;
  const cropH = boxH / scale;
  return {
    cropX: (imageW - cropW) / 2,
    cropY: (imageH - cropH) / 2,
    cropW,
    cropH,
    scaleX: scale,
    scaleY: scale,
  };
}
