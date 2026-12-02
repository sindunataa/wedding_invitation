import type { Theme } from '@wedding/design-schema';
import { z } from 'zod';
import type { RsvpStatus } from './guest';

/**
 * Attendance on the wedding day: every guest has a check-in code (shown as a QR on their personal
 * invitation), ushers scan it from a shared "penerima tamu" link protected by a PIN.
 */

export const CHECKIN_LIMITS = {
  maxPax: 50,
  /** Device clocks may run a little ahead; queued scans may be a while old. */
  futureSkewMs: 5 * 60_000,
  pastWindowMs: 48 * 3600_000,
  searchResults: 30,
  /** Souvenirs or envelopes recorded for one guest. */
  maxItems: 50,
  welcomeText: 120,
  giftNote: 200,
  /** Arrivals the welcome screen shows when it (re)loads. */
  screenRecent: 6,
} as const;

/**
 * 12 characters, 0-9 and A-Z. New codes use Crockford base32 (no I, L, O, U); codes given to
 * guests that existed before check-in arrived are hex. Both match this pattern.
 */
export const CHECKIN_CODE = /^[0-9A-Z]{12}$/;

/** Path of the check-in pass page; the QR encodes `<origin>/hadir/<code>`. */
export const CHECKIN_PASS_PATH = '/hadir/';

/** "abcd-efgh 1234" -> "ABCDEFGH1234" (what people may type by hand). */
export function normalizeCheckinCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

/** Code from a scanned QR: a pass URL (any host) or the bare code. Null when it is neither. */
export function checkinCodeFromScan(text: string): string | null {
  const trimmed = text.trim();
  const at = trimmed.lastIndexOf(CHECKIN_PASS_PATH);
  const candidate = normalizeCheckinCode(at >= 0 ? trimmed.slice(at + CHECKIN_PASS_PATH.length).split(/[?#/]/)[0]! : trimmed);
  return CHECKIN_CODE.test(candidate) ? candidate : null;
}

export const CHECKIN_METHODS = ['qr', 'search', 'walk_in'] as const;
export type CheckinMethod = (typeof CHECKIN_METHODS)[number];
export const CHECKIN_METHOD_LABELS: Record<CheckinMethod, string> = {
  qr: 'Pindai QR',
  search: 'Cari nama',
  walk_in: 'Tamu baru',
};

const paxSchema = z.coerce
  .number()
  .int()
  .min(1, 'Minimal 1 orang')
  .max(CHECKIN_LIMITS.maxPax, `Maksimal ${CHECKIN_LIMITS.maxPax} orang`);
/** When the usher scanned (the device clock); the server keeps it only when plausible. */
const scannedAtSchema = z.iso.datetime({ offset: true }).optional();
/** Made by the usher's phone, so a request resent from the offline queue is applied once. */
const clientRefSchema = z.uuid().optional();
const itemsSchema = z.coerce.number().int().min(0).max(CHECKIN_LIMITS.maxItems, `Maksimal ${CHECKIN_LIMITS.maxItems}`);
const giftNoteSchema = z
  .string()
  .trim()
  .max(CHECKIN_LIMITS.giftNote, `Catatan maksimal ${CHECKIN_LIMITS.giftNote} karakter`)
  .nullish()
  .transform((v) => v || null);

// ---------------------------------------------------------------- settings (couple)

/** Souvenir and envelope ("angpao") desk, and the welcome screen text. */
export const checkinSettingsSchema = z.object({
  souvenirEnabled: z.boolean().default(false),
  /** Hand one souvenir automatically at check-in (the usher can still change it). */
  souvenirAuto: z.boolean().default(true),
  /** Souvenirs prepared; null = not counted. */
  souvenirStock: z.coerce.number().int().min(0).max(100_000).nullish().transform((v) => v ?? null),
  angpaoEnabled: z.boolean().default(false),
  welcomeText: z
    .string()
    .trim()
    .max(CHECKIN_LIMITS.welcomeText, `Maksimal ${CHECKIN_LIMITS.welcomeText} karakter`)
    .nullish()
    .transform((v) => v || null),
});
export type CheckinSettingsInput = z.output<typeof checkinSettingsSchema>;

export const DEFAULT_WELCOME_TEXT = 'Selamat datang';

export interface CheckinSettingsDto extends CheckinSettingsInput {
  /** A welcome screen link exists. */
  screenActive: boolean;
}

export interface CheckinSettingsResponse {
  settings: CheckinSettingsDto;
}

/** The welcome screen link is shown once, when (re)created. */
export interface ScreenLinkResponse {
  token: string;
}

// ---------------------------------------------------------------- usher access (couple)

export const usherAccessInputSchema = z.object({
  label: z.string({ error: 'Nama akses wajib diisi' }).trim().min(1, 'Nama akses wajib diisi').max(60, 'Maksimal 60 karakter'),
  /** Last day the link works (YYYY-MM-DD, wedding time zone). Default: the day after the last event. */
  validUntil: z.iso.date({ error: 'Tanggal tidak valid' }).optional(),
});
export type UsherAccessInput = z.output<typeof usherAccessInputSchema>;

export interface UsherAccessDto {
  id: string;
  label: string;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  /** Not revoked and not expired. */
  active: boolean;
}

export interface UsherAccessListResponse {
  accesses: UsherAccessDto[];
}

/** The link token and PIN are shown once, right after creating the access. */
export interface CreateUsherAccessResponse {
  access: UsherAccessDto;
  token: string;
  pin: string;
}

// ---------------------------------------------------------------- usher session

export const USHER_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const usherLoginSchema = z.object({
  token: z.string().regex(USHER_TOKEN, 'Link penerima tamu tidak valid'),
  pin: z.string({ error: 'Masukkan PIN' }).trim().regex(/^\d{6}$/, 'PIN terdiri dari 6 angka'),
});
export type UsherLoginInput = z.output<typeof usherLoginSchema>;

export interface UsherWeddingDto {
  title: string;
  slug: string;
  groom: string;
  bride: string;
}

export interface UsherMeResponse {
  usher: { label: string; expiresAt: string };
  wedding: UsherWeddingDto;
  summary: CheckinSummary;
  settings: Pick<CheckinSettingsDto, 'souvenirEnabled' | 'souvenirAuto' | 'angpaoEnabled'>;
}

/** The whole guest list, cached on the usher's phone so scanning and search work offline. */
export interface UsherRosterEntry {
  id: string;
  name: string;
  groupName: string | null;
  maxPax: number;
  rsvp: { status: RsvpStatus; pax: number } | null;
  checkinCode: string;
  checkedIn: boolean;
}

export interface UsherRosterResponse {
  guests: UsherRosterEntry[];
}

// ---------------------------------------------------------------- check-ins

export const checkinInputSchema = z
  .object({
    code: z.string().trim().max(200).optional(),
    guestId: z.uuid().optional(),
    pax: paxSchema.optional(),
    checkedInAt: scannedAtSchema,
    clientRef: clientRefSchema,
  })
  .refine((v) => !!v.code !== !!v.guestId, { message: 'Kirim kode QR atau tamu yang dipilih' });
export type CheckinInput = z.output<typeof checkinInputSchema>;

export const walkInInputSchema = z.object({
  name: z.string({ error: 'Nama tamu wajib diisi' }).trim().min(1, 'Nama tamu wajib diisi').max(100, 'Nama maksimal 100 karakter'),
  groupName: z
    .string()
    .trim()
    .max(60, 'Grup maksimal 60 karakter')
    .nullish()
    .transform((v) => v || null),
  pax: paxSchema.default(1),
  checkedInAt: scannedAtSchema,
  clientRef: clientRefSchema,
});
export type WalkInInput = z.output<typeof walkInInputSchema>;

/** Corrections at the desk: head count, souvenirs handed, envelopes received, gift note. */
export const checkinUpdateSchema = z
  .object({
    pax: paxSchema.optional(),
    souvenirQty: itemsSchema.optional(),
    angpaoQty: itemsSchema.optional(),
    giftNote: giftNoteSchema.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Tidak ada yang diubah' });
export type CheckinUpdateInput = z.output<typeof checkinUpdateSchema>;

export interface CheckinDto {
  guestId: string;
  guestName: string;
  groupName: string | null;
  maxPax: number;
  rsvp: { status: RsvpStatus; pax: number } | null;
  pax: number;
  method: CheckinMethod;
  checkedInAt: string;
  souvenirQty: number;
  angpaoQty: number;
  giftNote: string | null;
  /** Who checked the guest in: an usher access label, "Mempelai", or null when that access is gone. */
  by: string | null;
}

export interface CheckinSummary {
  guests: number;
  invitedPax: number;
  rsvpAttending: number;
  rsvpAttendingPax: number;
  checkedIn: number;
  checkedInPax: number;
  walkIns: number;
  souvenirGiven: number;
  /** Null when the couple did not enter how many souvenirs they prepared. */
  souvenirStock: number | null;
  angpao: number;
  gifts: number;
}

export interface CheckinListResponse {
  checkins: CheckinDto[];
  summary: CheckinSummary;
}

export interface CheckinResultResponse {
  checkin: CheckinDto;
  /** The guest had already checked in; nothing was changed. */
  alreadyCheckedIn: boolean;
  summary: CheckinSummary;
}

/** A guest as the usher's name search shows them. */
export interface UsherGuestDto {
  id: string;
  name: string;
  groupName: string | null;
  maxPax: number;
  rsvp: { status: RsvpStatus; pax: number } | null;
  checkin: { pax: number; checkedInAt: string } | null;
}

export interface UsherGuestSearchResponse {
  guests: UsherGuestDto[];
}

/** GET /public/checkin-pass/:code — the page a guest sees when opening their own QR. */
export interface CheckinPassDto {
  guestName: string;
  maxPax: number;
  wedding: UsherWeddingDto;
  checkedInAt: string | null;
}

export interface CheckinPassResponse {
  pass: CheckinPassDto;
}

// ---------------------------------------------------------------- live updates (socket.io)

/** socket.io namespace of the live attendance feed (on the API origin). */
export const LIVE_NAMESPACE = '/live';

export const LIVE_EVENTS = {
  /** A check-in was created, changed or undone: CheckinLiveEvent. */
  checkin: 'checkin',
  /** The connection was refused or ended (usher link revoked, not logged in): { reason }. */
  sessionEnded: 'session-ended',
  /** Welcome screen only: a guest just arrived (ScreenArrival). Nothing else reaches the screen. */
  welcome: 'welcome',
} as const;

/** Who connects: the couple watching one wedding, or an usher (the wedding comes from their link). */
export type LiveAuth = { as: 'couple'; weddingId: string } | { as: 'usher' } | { as: 'screen'; token: string };

export type CheckinLiveEvent =
  | { type: 'created' | 'updated'; checkin: CheckinDto; summary: CheckinSummary }
  | { type: 'deleted'; guestId: string; summary: CheckinSummary }
  /** Only the totals changed (e.g. the souvenir stock). */
  | { type: 'summary'; summary: CheckinSummary };

export interface SessionEndedPayload {
  reason: string;
}

// ---------------------------------------------------------------- welcome screen ("Layar Sapa")

export const SCREEN_TOKEN = USHER_TOKEN;

/** What the welcome screen may know about an arrival: no RSVP, codes or who checked them in. */
export interface ScreenArrival {
  guestName: string;
  groupName: string | null;
  pax: number;
  checkedInAt: string;
}

/** GET /public/screens/:token */
export interface ScreenInfoResponse {
  wedding: UsherWeddingDto & { date: string | null };
  /** The invitation design's colours and fonts (null before a design exists). */
  theme: Theme | null;
  welcomeText: string;
  recent: ScreenArrival[];
  checkedIn: number;
}
