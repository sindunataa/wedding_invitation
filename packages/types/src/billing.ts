import { type DesignDocument, visibleSections } from '@wedding/design-schema';
import { z } from 'zod';

/**
 * Paid plans and add-ons, bought per invitation (see docs/product/paket-harga.md).
 * Prices live here, not in the database: an order copies the price it was made with.
 */
export const WEDDING_PLANS = ['basic', 'premium', 'exclusive'] as const;
export type WeddingPlan = (typeof WEDDING_PLANS)[number];

export interface PlanInfo {
  id: WeddingPlan;
  name: string;
  /** Rupiah. */
  price: number;
  /** The link stays active until this many months after the last event date. */
  activeMonths: number;
  /** Short selling points, shown on the plan cards. */
  features: string[];
}

export const PLANS: Record<WeddingPlan, PlanInfo> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    price: 99_000,
    activeMonths: 1,
    features: [
      'Semua template dan editor',
      'RSVP, ucapan, hitung mundur, peta',
      'Link pribadi per tamu, tamu tanpa batas',
      'Galeri sampai 10 foto',
      'Musik latar (upload lagu sendiri)',
      'Aktif sampai 1 bulan setelah acara',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Premium',
    price: 199_000,
    activeMonths: 12,
    features: [
      'Semua isi Basic',
      'Video latar dan video di slot foto',
      'Galeri sampai 40 foto',
      'Amplop digital, ucapan suara/video',
      'Kirim link via WhatsApp, ekspor CSV',
      'Aktif sampai 1 tahun setelah acara',
    ],
  },
  exclusive: {
    id: 'exclusive',
    name: 'Eksklusif',
    price: 349_000,
    activeMonths: 24,
    features: [
      'Semua isi Premium',
      'Buku tamu digital: QR check-in, layar sambutan',
      'Catatan souvenir dan angpao',
      'Galeri tanpa batas',
      'Bantuan prioritas',
      'Aktif sampai 2 tahun setelah acara',
    ],
  },
};

/** What each plan unlocks. Checked by the API (publish, saving a published design, features). */
export interface PlanLimits {
  /** Photos across all gallery widgets; null = no limit. */
  maxGalleryPhotos: number | null;
  /** Uploaded video as a section background, in a photo slot or the split-layout panel. */
  video: boolean;
  /** Amplop digital (gift widget with an account or an address). */
  gift: boolean;
  /** Guests may leave voice/video wishes. */
  mediaWishes: boolean;
  /** Send personal links via WhatsApp and export guests/RSVP as CSV. */
  guestTools: boolean;
  /** Buku tamu digital: ushers, QR check-in, welcome screen. */
  checkin: boolean;
}

export const PLAN_LIMITS: Record<WeddingPlan, PlanLimits> = {
  basic: { maxGalleryPhotos: 10, video: false, gift: false, mediaWishes: false, guestTools: false, checkin: false },
  premium: { maxGalleryPhotos: 40, video: true, gift: true, mediaWishes: true, guestTools: true, checkin: false },
  exclusive: { maxGalleryPhotos: null, video: true, gift: true, mediaWishes: true, guestTools: true, checkin: true },
};

export type PlanFeature = Exclude<keyof PlanLimits, 'maxGalleryPhotos'>;

export const PLAN_FEATURE_LABELS: Record<PlanFeature, string> = {
  video: 'Video latar',
  gift: 'Amplop digital',
  mediaWishes: 'Ucapan suara/video',
  guestTools: 'Kirim WhatsApp dan ekspor CSV',
  checkin: 'Buku tamu digital (check-in)',
};

/** The smallest plan that includes a feature. */
export function planFor(feature: PlanFeature): WeddingPlan {
  return WEDDING_PLANS.find((p) => PLAN_LIMITS[p][feature])!;
}

/** Whether a wedding with `plan` may use `feature` (no plan = nothing paid yet). */
export function planAllows(plan: WeddingPlan | null, feature: PlanFeature): boolean {
  return plan !== null && PLAN_LIMITS[plan][feature];
}

/** What a design uses that plans differ on. `isVideo` tells which `asset:` refs are videos. */
export interface DesignUsage {
  videos: number;
  galleryPhotos: number;
  gift: boolean;
}

export function designUsage(doc: DesignDocument, isVideo: (ref: string) => boolean): DesignUsage {
  const usage: DesignUsage = { videos: 0, galleryPhotos: 0, gift: false };
  const video = (ref: string | undefined) => {
    if (ref && isVideo(ref)) usage.videos++;
  };
  if (doc.presentation?.desktop === 'split') video(doc.presentation.sideMedia);
  for (const section of visibleSections(doc)) {
    video(section.background.video);
    for (const el of section.elements) {
      if (el.hidden) continue;
      if (el.type === 'image') video(el.src);
      if (el.type !== 'widget') continue;
      if (el.widget.kind === 'gallery') usage.galleryPhotos += el.widget.images.length;
      if (el.widget.kind === 'gift' && (el.widget.accounts.length > 0 || el.widget.address.trim())) usage.gift = true;
    }
  }
  return usage;
}

/** Why a design does not fit a plan (empty = it fits). */
export function planIssues(usage: DesignUsage, plan: WeddingPlan): string[] {
  const limits = PLAN_LIMITS[plan];
  const name = PLANS[plan].name;
  const issues: string[] = [];
  if (usage.videos > 0 && !limits.video) {
    issues.push(`Video latar atau video di slot foto butuh paket ${PLANS[planFor('video')].name} (paket ${name} hanya foto)`);
  }
  if (limits.maxGalleryPhotos !== null && usage.galleryPhotos > limits.maxGalleryPhotos) {
    issues.push(`Galeri berisi ${usage.galleryPhotos} foto, paket ${name} maksimal ${limits.maxGalleryPhotos}`);
  }
  if (usage.gift && !limits.gift) {
    issues.push(`Amplop digital butuh paket ${PLANS[planFor('gift')].name}`);
  }
  return issues;
}

/** The smallest plan the design fits in. */
export function requiredPlan(usage: DesignUsage): WeddingPlan {
  return WEDDING_PLANS.find((p) => planIssues(usage, p).length === 0) ?? 'exclusive';
}

/** Higher rank = bigger plan; upgrades only go up. */
export const planRank = (plan: WeddingPlan | null): number => (plan ? WEDDING_PLANS.indexOf(plan) + 1 : 0);

export const ADDONS = ['keep-forever', 'extend-year', 'identity-correction'] as const;
export type AddonId = (typeof ADDONS)[number];

export interface AddonInfo {
  id: AddonId;
  name: string;
  price: number;
  description: string;
}

export const ADDON_INFO: Record<AddonId, AddonInfo> = {
  'keep-forever': {
    id: 'keep-forever',
    name: 'Simpan Selamanya',
    price: 99_000,
    description:
      'Setelah masa aktif, undangan tetap bisa dibuka sebagai arsip kenangan (RSVP dan ucapan baru ditutup).',
  },
  'extend-year': {
    id: 'extend-year',
    name: 'Perpanjang 1 tahun',
    price: 49_000,
    description: 'Menambah masa aktif undangan 1 tahun.',
  },
  'identity-correction': {
    id: 'identity-correction',
    name: 'Koreksi nama/tanggal',
    price: 25_000,
    description: 'Satu kali tambahan untuk mengubah nama mempelai atau tanggal acara setelah bayar.',
  },
};

export const checkoutSchema = z
  .object({
    plan: z.enum(WEDDING_PLANS).optional(),
    addons: z.array(z.enum(ADDONS)).max(ADDONS.length).default([]),
  })
  .refine((v) => v.plan !== undefined || v.addons.length > 0, { message: 'Pilih paket atau add-on' })
  .refine((v) => new Set(v.addons).size === v.addons.length, { message: 'Add-on tidak boleh dobel', path: ['addons'] });
export type CheckoutInput = z.output<typeof checkoutSchema>;
export type CheckoutRequest = z.input<typeof checkoutSchema>;

/** One line of an order, copied when the order is made. */
export interface OrderItem {
  /** plan:<id> | upgrade:<id> | addon:<id> */
  sku: string;
  name: string;
  price: number;
}

export interface WeddingBilling {
  plan: WeddingPlan | null;
  keepForever: boolean;
  extraYears: number;
  identityCorrectionsLeft: number;
}

export interface PriceQuote {
  items: OrderItem[];
  amount: number;
}

/**
 * What an order for `input` contains for a wedding in state `current`, or the reason it cannot be
 * bought. Upgrades cost the difference to the plan already paid for.
 */
export function quoteOrder(current: WeddingBilling, input: CheckoutInput): PriceQuote | { error: string } {
  const items: OrderItem[] = [];
  if (input.plan) {
    if (planRank(input.plan) <= planRank(current.plan)) {
      return { error: 'Paket ini sudah aktif atau lebih rendah dari paket sekarang' };
    }
    const target = PLANS[input.plan];
    items.push(
      current.plan
        ? { sku: `upgrade:${target.id}`, name: `Upgrade ke ${target.name}`, price: target.price - PLANS[current.plan].price }
        : { sku: `plan:${target.id}`, name: `Paket ${target.name}`, price: target.price },
    );
  }
  if (input.addons.length > 0 && !current.plan && !input.plan) {
    return { error: 'Pilih paket dulu sebelum membeli add-on' };
  }
  for (const id of input.addons) {
    if (id === 'keep-forever' && current.keepForever) {
      return { error: 'Simpan Selamanya sudah aktif' };
    }
    const addon = ADDON_INFO[id];
    items.push({ sku: `addon:${id}`, name: addon.name, price: addon.price });
  }
  if (items.length === 0) return { error: 'Pilih paket atau add-on' };
  return { items, amount: items.reduce((sum, item) => sum + item.price, 0) };
}

/**
 * Last day the link is fully active (YYYY-MM-DD): the last event date plus the plan's months and
 * any bought years. Null without a plan or events.
 */
export function planActiveUntil(plan: WeddingPlan | null, lastEventDate: string | null, extraYears = 0): string | null {
  if (!plan || !lastEventDate) return null;
  const [y, m, d] = lastEventDate.split('-').map(Number) as [number, number, number];
  const months = PLANS[plan].activeMonths + extraYears * 12;
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  // Clamp to the month's last day (31 Jan + 1 month = 28/29 Feb, not 2/3 Mar).
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/**
 * Where a paid invitation is in its life: `active` until `activeUntil` (inclusive, in the wedding's
 * time zone), then `archived` with Simpan Selamanya (still opens, no new RSVP or wishes) or `ended`
 * (guests see that it has ended). No plan or no event date yet = active.
 */
export const INVITATION_PHASES = ['active', 'archived', 'ended'] as const;
export type InvitationPhase = (typeof INVITATION_PHASES)[number];
export const INVITATION_PHASE_LABELS: Record<InvitationPhase, string> = {
  active: 'Aktif',
  archived: 'Arsip kenangan',
  ended: 'Berakhir',
};

export interface InvitationLifecycle {
  /** Last fully active day (YYYY-MM-DD), null without a plan or events. */
  activeUntil: string | null;
  phase: InvitationPhase;
  /** What the invitation becomes after `activeUntil`: an archive with Simpan Selamanya. */
  afterwards: 'archived' | 'ended';
}

/** Today's date (YYYY-MM-DD) in an IANA time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function invitationLifecycle(
  billing: Pick<WeddingBilling, 'plan' | 'keepForever' | 'extraYears'>,
  lastEventDate: string | null,
  today: string,
): InvitationLifecycle {
  const activeUntil = planActiveUntil(billing.plan, lastEventDate, billing.extraYears);
  const afterwards = billing.keepForever ? 'archived' : 'ended';
  return { activeUntil, phase: !activeUntil || today <= activeUntil ? 'active' : afterwards, afterwards };
}

/** Days from `today` to `date` (both YYYY-MM-DD); negative once past. */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export const ORDER_STATUSES = ['pending', 'paid', 'expired', 'failed', 'refunded'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Menunggu pembayaran',
  paid: 'Lunas',
  expired: 'Kedaluwarsa',
  failed: 'Gagal',
  refunded: 'Dikembalikan',
};

export interface OrderDto {
  code: string;
  status: OrderStatus;
  amount: number;
  items: OrderItem[];
  /** qris, bank_transfer, gopay, ... once the guest chose a method. */
  paymentType: string | null;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
}

/** GET /weddings/:id/billing */
export interface BillingResponse {
  billing: WeddingBilling & { activeUntil: string | null };
  /** The smallest plan the current design fits in. */
  requiredPlan: WeddingPlan;
  /** What the current design uses beyond the active plan (empty without a plan). */
  issues: string[];
  orders: OrderDto[];
}

/** POST /weddings/:id/checkout — open the payment popup with `snapToken`. */
export interface CheckoutResponse {
  order: OrderDto;
  snapToken: string;
  /** Payment page for when the popup cannot open. */
  redirectUrl: string;
}

/** GET /orders/:code */
export interface OrderResponse {
  order: OrderDto;
}

/** "Rp 199.000" */
export const formatRupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`;
