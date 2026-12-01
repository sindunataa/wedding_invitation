import { ASSET_LIMITS } from '@wedding/types';
import sharp from 'sharp';

export class InvalidImageError extends Error {}

export interface ProcessedImage {
  main: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}

/** Refuse decompression bombs (a tiny file that expands to gigapixels). */
const MAX_INPUT_PIXELS = 60_000_000;
const SUPPORTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'heif']);

/**
 * Normalizes an uploaded photo: decodes it (so the content, not the file name, decides),
 * applies the camera orientation, drops metadata (EXIF incl. GPS), and stores a WebP no larger
 * than ASSET_LIMITS.maxImageSide plus a thumbnail.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  let format: string | undefined;
  try {
    format = (await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata()).format;
  } catch {
    throw new InvalidImageError('File ini bukan gambar yang bisa dibaca.');
  }
  if (!format || !SUPPORTED_FORMATS.has(format)) {
    throw new InvalidImageError('Format gambar belum didukung. Gunakan JPG, PNG, WebP, AVIF, atau GIF.');
  }

  try {
    // animated: false = first frame only for GIF/WebP animations.
    const base = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, animated: false }).rotate();
    const fit = (side: number) => ({ width: side, height: side, fit: 'inside' as const, withoutEnlargement: true });
    const [main, thumb] = await Promise.all([
      base.clone().resize(fit(ASSET_LIMITS.maxImageSide)).webp({ quality: 82 }).toBuffer({ resolveWithObject: true }),
      base.clone().resize(fit(ASSET_LIMITS.thumbSide)).webp({ quality: 72 }).toBuffer(),
    ]);
    return { main: main.data, thumb, width: main.info.width, height: main.info.height };
  } catch {
    // e.g. HEIC from iPhones (HEVC is not in the bundled decoder).
    throw new InvalidImageError('Gambar tidak bisa diproses. Foto HEIC dari iPhone: ubah dulu ke JPG.');
  }
}
