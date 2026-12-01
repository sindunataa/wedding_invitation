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
  /** Formats accepted for upload (always stored as WebP). */
  acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'] as const,
} as const;

export interface AssetDto {
  id: string;
  /** Use in Design JSON as `asset:<id>`. */
  ref: `asset:${string}`;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalName: string;
  createdAt: string;
}

/** What the renderer needs to draw an `asset:<id>` reference. */
export interface AssetUrlDto {
  url: string;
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
