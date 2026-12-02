import { z } from 'zod';

/** Guests of a wedding, their personal invitation links and RSVPs. */
export const GUEST_LIMITS = {
  maxGuests: 2000,
  maxBulk: 500,
  maxPax: 20,
} as const;

export const RSVP_STATUSES = ['attending', 'not_attending', 'maybe'] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];
export const RSVP_LABELS: Record<RsvpStatus, string> = {
  attending: 'Hadir',
  not_attending: 'Tidak hadir',
  maybe: 'Masih ragu',
};

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .nullish()
    .transform((v) => v || null);

export const guestInputSchema = z.object({
  name: z
    .string({ error: 'Nama tamu wajib diisi' })
    .trim()
    .min(1, 'Nama tamu wajib diisi')
    .max(100, 'Nama maksimal 100 karakter'),
  /** WhatsApp number as typed (08…, +62…, 62…). */
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{6,24}$/, 'Nomor HP tidak valid')
    .nullish()
    .or(z.literal(''))
    .transform((v) => v || null),
  groupName: optionalText(60, 'Grup'),
  /** How many people the invitation covers (incl. the guest). */
  maxPax: z.coerce.number().int().min(1, 'Minimal 1 orang').max(GUEST_LIMITS.maxPax, `Maksimal ${GUEST_LIMITS.maxPax} orang`).default(2),
});
export type GuestInput = z.output<typeof guestInputSchema>;
export type GuestRequest = z.input<typeof guestInputSchema>;

export const bulkGuestsSchema = z.object({
  guests: z
    .array(guestInputSchema)
    .min(1, 'Tidak ada tamu untuk diimpor')
    .max(GUEST_LIMITS.maxBulk, `Maksimal ${GUEST_LIMITS.maxBulk} tamu per impor`),
});
export type BulkGuestsInput = z.output<typeof bulkGuestsSchema>;

export const rsvpInputSchema = z
  .object({
    status: z.enum(RSVP_STATUSES, { error: 'Pilih kehadiran' }),
    pax: z.coerce.number().int().min(0).max(GUEST_LIMITS.maxPax).default(1),
    note: optionalText(300, 'Catatan'),
  })
  .transform((v) => ({ ...v, pax: v.status === 'attending' ? Math.max(1, v.pax) : 0 }));
export type RsvpInput = z.output<typeof rsvpInputSchema>;
export type RsvpRequest = z.input<typeof rsvpInputSchema>;

export interface RsvpDto {
  status: RsvpStatus;
  pax: number;
  note: string | null;
  updatedAt: string;
}

export interface GuestDto {
  id: string;
  name: string;
  phone: string | null;
  groupName: string | null;
  maxPax: number;
  token: string;
  openedAt: string | null;
  openCount: number;
  rsvp: RsvpDto | null;
  /** When the guest arrived (checked in by an usher or the couple). */
  checkedInAt: string | null;
  checkinCode: string;
  createdAt: string;
}

export interface GuestStats {
  guests: number;
  /** Sum of maxPax: how many seats the invitations cover. */
  invitedPax: number;
  opened: number;
  attending: number;
  attendingPax: number;
  notAttending: number;
  maybe: number;
  pending: number;
}

export interface GuestListResponse {
  guests: GuestDto[];
  stats: GuestStats;
}

export interface GuestResponse {
  guest: GuestDto;
}

export interface BulkGuestsResponse {
  created: number;
  guests: GuestDto[];
}

/** What the invitation page knows about the guest behind a personal link. */
export interface PublicGuestDto {
  name: string;
  groupName: string | null;
  maxPax: number;
  rsvp: RsvpDto | null;
  /** Shown as a QR on the invitation; ushers scan it on the wedding day. */
  checkinCode: string;
}

export interface PublicGuestResponse {
  guest: PublicGuestDto;
}

export interface RsvpResponse {
  rsvp: RsvpDto;
}

/** Normalizes an Indonesian phone number for wa.me links: "0812-3456" -> "628123456". */
export function waNumber(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, '').replace(/^\+/, '');
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
}

/** Parses pasted CSV/TSV (from Excel or Google Sheets): name, phone, group, maxPax per line. */
export function parseGuestRows(text: string): GuestRequest[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(line.includes('\t') ? '\t' : /[;,]/).map((c) => c.trim().replace(/^"|"$/g, '')))
    .filter((cols) => !/^nama$|^name$/i.test(cols[0] ?? ''))
    .map(([name = '', phone = '', groupName = '', maxPax = '']) => ({
      name,
      phone: phone || null,
      groupName: groupName || null,
      maxPax: maxPax ? Number(maxPax) : undefined,
    }));
}
