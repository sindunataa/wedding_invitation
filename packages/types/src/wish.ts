import { z } from 'zod';

/** Guest messages ("ucapan") on the invitation: text, voice note or round video. */
export type WishMediaKind = 'audio' | 'video';

export const WISH_LIMITS = {
  nameMax: 60,
  messageMax: 500,
  /**
   * Bytes per second of recording allowed (generous: Opus voice is ~4 KB/s, phone video
   * ~150-300 KB/s). The cap is maxSeconds × rate, so a file cannot be much longer than allowed.
   */
  audioBytesPerSecond: 24 * 1024,
  videoBytesPerSecond: 400 * 1024,
  /** Hard ceiling for any upload, whatever the widget allows. */
  maxUploadBytes: 25 * 1024 * 1024,
  pageSize: 20,
  /** Recording bitrates used by the browser recorder. */
  recorderAudioBps: 32_000,
  recorderVideoBps: 1_000_000,
} as const;

/** Text fields of POST /public/weddings/:slug/wishes (multipart; the recording is "file"). */
export const createWishSchema = z
  .object({
    guestName: z
      .string({ error: 'Nama wajib diisi' })
      .trim()
      .min(1, 'Nama wajib diisi')
      .max(WISH_LIMITS.nameMax, `Nama maksimal ${WISH_LIMITS.nameMax} karakter`),
    message: z
      .string()
      .trim()
      .max(WISH_LIMITS.messageMax, `Ucapan maksimal ${WISH_LIMITS.messageMax} karakter`)
      .default(''),
    mediaKind: z.enum(['none', 'audio', 'video']).default('none'),
    /** Reported by the recorder; checked against the widget's limit. */
    durationMs: z.coerce.number().int().min(0).max(10 * 60_000).optional(),
    /** Honeypot: hidden from people, filled by bots. Must stay empty. */
    website: z.string().max(200).optional(),
  });
export type CreateWishInput = z.output<typeof createWishSchema>;

export interface WishMediaDto {
  kind: WishMediaKind;
  url: string;
  mimeType: string;
  durationMs: number | null;
}

export interface WishDto {
  id: string;
  guestName: string;
  message: string;
  media: WishMediaDto | null;
  createdAt: string;
}

/** Owner view: also hidden ones. */
export interface OwnerWishDto extends WishDto {
  hidden: boolean;
  sizeBytes: number | null;
}

export interface WishListResponse {
  wishes: WishDto[];
  /** Pass as ?before= for the next (older) page; null when there is none. */
  nextBefore: string | null;
}

export interface OwnerWishListResponse {
  wishes: OwnerWishDto[];
  counts: { total: number; hidden: number; audio: number; video: number };
}

export interface WishResponse {
  wish: WishDto;
}

export const updateWishSchema = z.object({ hidden: z.boolean() });
export type UpdateWishInput = z.output<typeof updateWishSchema>;
