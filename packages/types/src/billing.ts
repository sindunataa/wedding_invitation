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
      'Musik dari pustaka',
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
      'Upload lagu sendiri',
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
