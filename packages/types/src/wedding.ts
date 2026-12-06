import type { DesignDocument } from '@wedding/design-schema';
import { z } from 'zod';
import type { AssetUrlMap } from './asset';
import type { InvitationLifecycle, WeddingPlan } from './billing';
import type { IdentityLockInfo } from './identity';

// ---------------------------------------------------------------------------
// Time zones: Indonesia has three, none with daylight saving, so a fixed offset is exact.
// ---------------------------------------------------------------------------

export const WEDDING_TIMEZONES = {
  'Asia/Jakarta': { label: 'WIB', offset: '+07:00' },
  'Asia/Makassar': { label: 'WITA', offset: '+08:00' },
  'Asia/Jayapura': { label: 'WIT', offset: '+09:00' },
} as const;
export type WeddingTimezone = keyof typeof WEDDING_TIMEZONES;
export const weddingTimezoneSchema = z.enum(['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'], {
  error: 'Zona waktu tidak valid',
});

// ---------------------------------------------------------------------------
// Slug: the public address, example.com/<slug>
// ---------------------------------------------------------------------------

export const SLUG_MIN = 3;
export const SLUG_MAX = 60;

/** Words that are (or will be) app routes, so they can never be an invitation address. */
export const RESERVED_SLUGS: readonly string[] = [
  'about', 'admin', 'api', 'app', 'assets', 'auth', 'billing', 'blog', 'contact', 'dashboard',
  'design', 'docs', 'editor', 'favicon', 'forgot-password', 'hadir', 'harga', 'help', 'invitation', 'invitations',
  'kebijakan-privasi', 'kebijakan-refund', 'kontak',
  'layar', 'login', 'logout', 'mail', 'new', 'ornaments', 'penerima', 'pratinjau', 'preview', 'pricing', 'privacy', 'profile',
  'public', 'register', 'syarat-ketentuan',
  'reset-password', 'robots', 'settings', 'sitemap', 'static', 'status', 'support', 'template',
  'templates', 'terms', 'undangan', 'user', 'users', 'wedding', 'weddings', 'www',
];
const RESERVED = new Set(RESERVED_SLUGS);

export function isReservedSlug(slug: string): boolean {
  return RESERVED.has(slug);
}

/** "Rizky & Aisyah" -> "rizky-aisyah"; strips accents and anything that is not a-z or 0-9. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');
}

export const slugSchema = z
  .string({ error: 'Alamat undangan wajib diisi' })
  .trim()
  .toLowerCase()
  .min(SLUG_MIN, `Alamat minimal ${SLUG_MIN} karakter`)
  .max(SLUG_MAX, `Alamat maksimal ${SLUG_MAX} karakter`)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Hanya huruf kecil, angka, dan tanda hubung (-) di tengah',
  )
  .refine((s) => !isReservedSlug(s), 'Alamat ini tidak bisa dipakai');

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

/** Optional free text: "" and missing both become null. */
function optionalText(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .nullish()
    .transform((v) => v || null);
}

const nicknameSchema = z
  .string({ error: 'Nama panggilan wajib diisi' })
  .trim()
  .min(1, 'Nama panggilan wajib diisi')
  .max(40, 'Nama panggilan maksimal 40 karakter');

const instagramSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, ''))
  .pipe(z.string().regex(/^[A-Za-z0-9._]{0,30}$/, 'Username Instagram tidak valid'))
  .nullish()
  .transform((v) => v || null);

// ---------------------------------------------------------------------------
// Couple
// ---------------------------------------------------------------------------

export const PARTNER_ROLES = ['groom', 'bride'] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

export const personSchema = z.object({
  fullName: optionalText(120, 'Nama lengkap'),
  nickname: nicknameSchema,
  fatherName: optionalText(120, 'Nama ayah'),
  motherName: optionalText(120, 'Nama ibu'),
  /** e.g. "Putra pertama", "Putri kedua". */
  childOrder: optionalText(40, 'Keterangan anak ke-'),
  instagram: instagramSchema,
});

export const coupleSchema = z.object({
  groom: personSchema,
  bride: personSchema,
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export const EVENT_KINDS = ['akad', 'pemberkatan', 'resepsi', 'ngunduh-mantu', 'lainnya'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  akad: 'Akad Nikah',
  pemberkatan: 'Pemberkatan',
  resepsi: 'Resepsi',
  'ngunduh-mantu': 'Ngunduh Mantu',
  lainnya: 'Acara lainnya',
};

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Jam tidak valid (JJ:MM)');

export const MAX_EVENTS = 10;

export const eventSchema = z
  .object({
    kind: z.enum(EVENT_KINDS, { error: 'Jenis acara tidak valid' }),
    name: z
      .string({ error: 'Nama acara wajib diisi' })
      .trim()
      .min(1, 'Nama acara wajib diisi')
      .max(60, 'Nama acara maksimal 60 karakter'),
    /** Local calendar date, YYYY-MM-DD. */
    date: z.iso.date({ error: 'Tanggal tidak valid' }),
    /** Local wall-clock time, HH:MM, in the wedding's time zone. */
    startTime: timeSchema,
    /** null = "selesai" (until done). */
    endTime: z
      .union([timeSchema, z.literal('')], { error: 'Jam tidak valid (JJ:MM)' })
      .nullish()
      .transform((v) => v || null),
    venueName: z
      .string({ error: 'Nama tempat wajib diisi' })
      .trim()
      .min(1, 'Nama tempat wajib diisi')
      .max(120, 'Nama tempat maksimal 120 karakter'),
    address: optionalText(500, 'Alamat'),
    mapsUrl: z
      .union([
        z.url({ protocol: /^https$/, error: 'Link harus alamat lengkap yang diawali https://' }),
        z.literal(''),
      ])
      .nullish()
      .transform((v) => v || null),
  })
  .refine((e) => !e.endTime || e.endTime > e.startTime, {
    path: ['endTime'],
    message: 'Jam selesai harus setelah jam mulai',
  });

export const eventsSchema = z.object({
  events: z.array(eventSchema).max(MAX_EVENTS, `Maksimal ${MAX_EVENTS} acara`),
});

// ---------------------------------------------------------------------------
// Wedding requests
// ---------------------------------------------------------------------------

export const createWeddingSchema = z.object({
  groomNickname: nicknameSchema,
  brideNickname: nicknameSchema,
  slug: slugSchema,
});

export const updateWeddingSchema = z.object({
  title: z
    .string({ error: 'Judul wajib diisi' })
    .trim()
    .min(1, 'Judul wajib diisi')
    .max(120, 'Judul maksimal 120 karakter'),
  slug: slugSchema,
  timezone: weddingTimezoneSchema,
});

export type CreateWeddingRequest = z.input<typeof createWeddingSchema>;
export type CreateWeddingInput = z.output<typeof createWeddingSchema>;
export type UpdateWeddingRequest = z.input<typeof updateWeddingSchema>;
export type UpdateWeddingInput = z.output<typeof updateWeddingSchema>;
export type CoupleRequest = z.input<typeof coupleSchema>;
export type CoupleInput = z.output<typeof coupleSchema>;
export type PersonInput = z.output<typeof personSchema>;
export type EventsRequest = z.input<typeof eventsSchema>;
export type EventsInput = z.output<typeof eventsSchema>;
export type EventInput = z.output<typeof eventSchema>;

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export type WeddingStatus = 'draft' | 'published';

export type PersonDto = PersonInput;

export interface WeddingEventDto extends EventInput {
  id: string;
}

export interface WeddingSummaryDto {
  id: string;
  slug: string;
  title: string;
  status: WeddingStatus;
  /** ISO 8601 or null when never published / unpublished. */
  publishedAt: string | null;
  /** Earliest event date (YYYY-MM-DD), for sorting and display. */
  firstEventDate: string | null;
  /** Paid plan; null = not paid yet (can be designed and previewed, not published). */
  plan: WeddingPlan | null;
  updatedAt: string;
}

export interface WeddingDetailDto extends WeddingSummaryDto {
  timezone: WeddingTimezone;
  couple: { groom: PersonDto; bride: PersonDto };
  events: WeddingEventDto[];
  /** Names and event dates are locked once paid (see checkIdentity). */
  identity: IdentityLockInfo;
  /** Active period and what happens after it (see invitationLifecycle). */
  lifecycle: InvitationLifecycle;
  /** Shareable watermarked preview (/pratinjau/<token>), null when none or expired. */
  previewLink: PreviewLinkDto | null;
  createdAt: string;
}

export interface WeddingResponse {
  wedding: WeddingDetailDto;
}

/** How long a shared preview link works; the owner can make a new one any time. */
export const PREVIEW_LINK_DAYS = 7;

export interface PreviewLinkDto {
  token: string;
  /** ISO 8601 */
  expiresAt: string;
}

export interface WeddingListResponse {
  weddings: WeddingSummaryDto[];
}

export interface SlugAvailabilityResponse {
  slug: string;
  available: boolean;
  /** Why it cannot be used (invalid, reserved or taken). */
  reason?: string;
}

/** Wedding data anyone can see once published (no owner, no ids). */
export interface PublicWeddingInfo {
  slug: string;
  title: string;
  timezone: WeddingTimezone;
  couple: { groom: PersonDto; bride: PersonDto };
  events: Omit<WeddingEventDto, 'id'>[];
  /** Past its active period with Simpan Selamanya: still shown, RSVP and new wishes closed. */
  archived?: boolean;
  /** Shared preview (/pratinjau/<token>): watermarked, RSVP and wishes closed. */
  preview?: boolean;
}

/** GET /public/weddings/:slug: the data plus the design (null until one was made in the editor). */
export interface PublicWeddingDto extends PublicWeddingInfo {
  design: DesignDocument | null;
  /** URLs of the uploaded images the design uses (`asset:<id>` references). */
  assets: AssetUrlMap;
}

export interface PublicWeddingResponse {
  wedding: PublicWeddingDto;
}

// ---------------------------------------------------------------------------
// Rules shared by API (enforced) and dashboard (checklist)
// ---------------------------------------------------------------------------

/** What still blocks publishing, as sentences for the user. Empty = ready. */
export function getPublishIssues(wedding: Pick<WeddingDetailDto, 'couple' | 'events'>): string[] {
  const issues: string[] = [];
  if (!wedding.couple.groom.fullName) issues.push('Nama lengkap mempelai pria belum diisi');
  if (!wedding.couple.bride.fullName) issues.push('Nama lengkap mempelai wanita belum diisi');
  if (wedding.events.length === 0) issues.push('Belum ada acara');
  return issues;
}

// ---------------------------------------------------------------------------
// Display formatting (Indonesian)
// ---------------------------------------------------------------------------

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2026-12-12" -> "Sabtu, 12 Desember 2026". The date is a calendar date, so no zone shift. */
export function formatEventDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00Z`));
}

/** "08:00", "10:00" -> "08.00 – 10.00 WIB"; end null -> "08.00 WIB – selesai". */
export function formatEventTime(
  startTime: string,
  endTime: string | null,
  timezone: WeddingTimezone,
): string {
  const zone = WEDDING_TIMEZONES[timezone].label;
  const dot = (t: string) => t.slice(0, 5).replace(':', '.');
  return endTime
    ? `${dot(startTime)} – ${dot(endTime)} ${zone}`
    : `${dot(startTime)} ${zone} – selesai`;
}

/** Absolute start instant of an event (for countdowns): "2026-12-12", "08:00", Jakarta -> Date. */
export function eventStartInstant(date: string, startTime: string, timezone: WeddingTimezone): Date {
  return new Date(`${date}T${startTime.slice(0, 5)}:00${WEDDING_TIMEZONES[timezone].offset}`);
}

// ---------------------------------------------------------------------------
// Links guests can act on: add to calendar, confirm over WhatsApp
// ---------------------------------------------------------------------------

/** Date -> "20271010T010000Z" (the form Google Calendar wants). */
const calendarStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/**
 * "Add to Google Calendar" link for one event. Without an end time the event lasts two hours.
 * `details` usually carries the invitation link.
 */
export function googleCalendarUrl(
  event: Pick<EventInput, 'name' | 'date' | 'startTime' | 'endTime' | 'venueName' | 'address'>,
  timezone: WeddingTimezone,
  title: string,
  details = '',
): string {
  const start = eventStartInstant(event.date, event.startTime, timezone);
  const end = event.endTime ? eventStartInstant(event.date, event.endTime, timezone) : new Date(start.getTime() + 2 * 3600_000);
  const params: Array<[string, string]> = [
    ['action', 'TEMPLATE'],
    ['text', title],
    ['dates', `${calendarStamp(start)}/${calendarStamp(end)}`],
    ['details', details],
    ['location', [event.venueName, event.address].filter(Boolean).join(', ')],
    ['ctz', timezone],
  ];
  return `https://calendar.google.com/calendar/render?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

/**
 * A phone number as WhatsApp wants it (country code, digits only): "0812-3456 789" and
 * "+62 812 3456 789" -> "628123456789". Null when it cannot be a phone number.
 */
export function whatsappNumber(raw: string | null | undefined): string | null {
  let digits = (raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

/** wa.me link with a prefilled message, or null when the number is not usable. */
export function whatsappUrl(raw: string | null | undefined, message: string): string | null {
  const number = whatsappNumber(raw);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}

// ---------------------------------------------------------------------------
// Placeholder data for Design JSON text ("{{couple.groom.nickname}}")
// ---------------------------------------------------------------------------

/** Placeholder keys cannot contain "-", so "ngunduh-mantu" becomes "ngunduh_mantu". */
export const eventPlaceholderKey = (kind: EventKind) => kind.replace(/-/g, '_');

type PlaceholderWedding = Pick<PublicWeddingInfo, 'couple' | 'events' | 'timezone'>;

/**
 * The object text placeholders are resolved against. The editor and the public renderer use the
 * same data, so what the couple sees while designing is what guests see.
 */
export function buildPlaceholderData(wedding: PlaceholderWedding, guestName = 'Nama Tamu') {
  const person = (p: PersonDto) => ({
    name: p.fullName ?? p.nickname,
    fullName: p.fullName ?? '',
    nickname: p.nickname,
    father: p.fatherName ?? '',
    mother: p.motherName ?? '',
    childOrder: p.childOrder ?? '',
    instagram: p.instagram ? `@${p.instagram}` : '',
  });
  const events: Record<string, Record<string, string>> = {};
  for (const event of wedding.events) {
    const key = eventPlaceholderKey(event.kind);
    if (events[key]) continue; // the first event of each kind wins
    events[key] = {
      name: event.name,
      date: formatEventDate(event.date),
      time: formatEventTime(event.startTime, event.endTime, wedding.timezone),
      venue: event.venueName,
      address: event.address ?? '',
    };
  }
  return {
    couple: { groom: person(wedding.couple.groom), bride: person(wedding.couple.bride) },
    events,
    guest: { name: guestName },
  };
}

/** Placeholders offered by the editor's "insert data" menu. */
export const PLACEHOLDER_OPTIONS: ReadonlyArray<{ path: string; label: string }> = [
  { path: 'couple.groom.nickname', label: 'Panggilan pria' },
  { path: 'couple.bride.nickname', label: 'Panggilan wanita' },
  { path: 'couple.groom.name', label: 'Nama lengkap pria' },
  { path: 'couple.bride.name', label: 'Nama lengkap wanita' },
  { path: 'couple.groom.father', label: 'Ayah pria' },
  { path: 'couple.groom.mother', label: 'Ibu pria' },
  { path: 'couple.bride.father', label: 'Ayah wanita' },
  { path: 'couple.bride.mother', label: 'Ibu wanita' },
  { path: 'couple.groom.childOrder', label: 'Pria anak ke-' },
  { path: 'couple.bride.childOrder', label: 'Wanita anak ke-' },
  ...EVENT_KINDS.flatMap((kind) => {
    const key = eventPlaceholderKey(kind);
    const label = EVENT_KIND_LABELS[kind];
    return [
      { path: `events.${key}.date`, label: `${label}: tanggal` },
      { path: `events.${key}.time`, label: `${label}: jam` },
      { path: `events.${key}.venue`, label: `${label}: tempat` },
      { path: `events.${key}.address`, label: `${label}: alamat` },
    ];
  }),
  { path: 'guest.name', label: 'Nama tamu' },
];
