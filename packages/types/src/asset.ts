import { findOrnament, ornamentIdOf, ornamentUrl, type Theme } from '@wedding/design-schema';

/** Upload limits shared by the API (enforced) and the web (checked before uploading). */
export const ASSET_LIMITS = {
  /** Per file, before processing. */
  maxUploadBytes: 15 * 1024 * 1024,
  /** Per wedding, after processing (sum of stored files). */
  maxWeddingBytes: 300 * 1024 * 1024,
  maxWeddingAssets: 200,
  /** Longest side of the stored image and of its thumbnail. */
  maxImageSide: 2400,
  thumbSide: 480,
  /** Image formats accepted for upload (always stored as WebP). */
  acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'] as const,
  /** Audio (background music) is stored as uploaded. */
  maxAudioBytes: 12 * 1024 * 1024,
  acceptedAudioTypes: ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/flac'] as const,
  /** Background video (sections, the desktop side panel) is stored as uploaded, without sound needs. */
  maxVideoBytes: 40 * 1024 * 1024,
  acceptedVideoTypes: ['video/mp4', 'video/webm', 'video/quicktime'] as const,
} as const;

export type AssetKind = 'image' | 'audio' | 'video';

export interface AssetDto {
  id: string;
  kind: AssetKind;
  /** Use in Design JSON as `asset:<id>`. */
  ref: `asset:${string}`;
  url: string;
  /** Images only. */
  thumbUrl: string | null;
  /** Images only (0 for audio and video). */
  width: number;
  height: number;
  mimeType: string;
  sizeBytes: number;
  originalName: string;
  createdAt: string;
}

/** What the renderer needs to draw an `asset:<id>` reference. */
export interface AssetUrlDto {
  url: string;
  kind: AssetKind;
  /** 0 for audio and video. */
  width: number;
  height: number;
}

/** Map from asset id to its URL, for resolving `asset:<id>` references. */
export type AssetUrlMap = Record<string, AssetUrlDto>;

export interface AssetResponse {
  asset: AssetDto;
}

export interface AssetListResponse {
  assets: AssetDto[];
  usage: { count: number; bytes: number; maxCount: number; maxBytes: number };
}

/** Resolves an image `src` (asset reference or https URL) to something an <img> can load. */
export function resolveAssetUrl(src: string | undefined, assets: AssetUrlMap): string | null {
  if (!src) return null;
  if (src.startsWith('asset:')) return assets[src.slice('asset:'.length)]?.url ?? null;
  return src.startsWith('https://') ? src : null;
}

/**
 * Like resolveAssetUrl, plus built-in ornaments (`ornament:<id>`), which are served in the
 * theme's colours. Unknown ornaments resolve to null.
 */
export function resolveImageSrc(src: string | undefined, assets: AssetUrlMap, theme: Theme): string | null {
  const ornament = ornamentIdOf(src);
  if (ornament !== null) return findOrnament(ornament) ? ornamentUrl(ornament, theme) : null;
  return resolveAssetUrl(src, assets);
}
