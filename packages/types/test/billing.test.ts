import { designDocumentSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import { describe, expect, it } from 'vitest';
import {
  checkoutSchema,
  daysUntil,
  designUsage,
  formatRupiah,
  invitationLifecycle,
  planActiveUntil,
  planAllows,
  planFor,
  planIssues,
  quoteOrder,
  requiredPlan,
  todayIn,
  type WeddingBilling,
} from '../src';

const unpaid: WeddingBilling = { plan: null, keepForever: false, extraYears: 0, identityCorrectionsLeft: 1 };
const basic: WeddingBilling = { ...unpaid, plan: 'basic' };

describe('checkoutSchema', () => {
  it('needs a plan or an add-on', () => {
    expect(checkoutSchema.safeParse({}).success).toBe(false);
    expect(checkoutSchema.safeParse({ plan: 'premium' }).success).toBe(true);
    expect(checkoutSchema.safeParse({ addons: ['keep-forever'] }).success).toBe(true);
  });

  it('refuses unknown or repeated items', () => {
    expect(checkoutSchema.safeParse({ plan: 'gold' }).success).toBe(false);
    expect(checkoutSchema.safeParse({ addons: ['extend-year', 'extend-year'] }).success).toBe(false);
  });
});

describe('quoteOrder', () => {
  it('prices a first plan with add-ons', () => {
    expect(quoteOrder(unpaid, { plan: 'premium', addons: ['keep-forever'] })).toEqual({
      items: [
        { sku: 'plan:premium', name: 'Paket Premium', price: 199_000 },
        { sku: 'addon:keep-forever', name: 'Simpan Selamanya', price: 99_000 },
      ],
      amount: 298_000,
    });
  });

  it('charges the difference for an upgrade', () => {
    expect(quoteOrder(basic, { plan: 'exclusive', addons: [] })).toEqual({
      items: [{ sku: 'upgrade:exclusive', name: 'Upgrade ke Eksklusif', price: 250_000 }],
      amount: 250_000,
    });
  });

  it('refuses an empty basket', () => {
    expect(quoteOrder(basic, { addons: [] })).toEqual({ error: 'Pilih paket atau add-on' });
  });

  it('refuses downgrades, the same plan, add-ons without a plan and owned add-ons', () => {
    expect(quoteOrder({ ...unpaid, plan: 'premium' }, { plan: 'basic', addons: [] })).toHaveProperty('error');
    expect(quoteOrder(basic, { plan: 'basic', addons: [] })).toHaveProperty('error');
    expect(quoteOrder(unpaid, { addons: ['extend-year'] })).toHaveProperty('error');
    expect(quoteOrder({ ...basic, keepForever: true }, { addons: ['keep-forever'] })).toHaveProperty('error');
  });
});

describe('planActiveUntil', () => {
  it('adds the plan months and bought years to the last event date', () => {
    expect(planActiveUntil('basic', '2027-07-10')).toBe('2027-08-10');
    expect(planActiveUntil('premium', '2027-07-10')).toBe('2028-07-10');
    expect(planActiveUntil('basic', '2027-07-10', 1)).toBe('2028-08-10');
  });

  it('clamps to the end of a shorter month', () => {
    expect(planActiveUntil('basic', '2027-01-31')).toBe('2027-02-28');
  });

  it('is null without a plan or a date', () => {
    expect(planActiveUntil(null, '2027-07-10')).toBeNull();
    expect(planActiveUntil('basic', null)).toBeNull();
  });
});

describe('invitationLifecycle', () => {
  it('is active through the last day, then archived or ended', () => {
    expect(invitationLifecycle(basic, '2027-07-10', '2027-08-10')).toEqual({ activeUntil: '2027-08-10', phase: 'active', afterwards: 'ended' });
    expect(invitationLifecycle(basic, '2027-07-10', '2027-08-11').phase).toBe('ended');
    expect(invitationLifecycle({ ...basic, keepForever: true }, '2027-07-10', '2027-08-11').phase).toBe('archived');
  });

  it('counts bought years and stays active without a plan or a date', () => {
    expect(invitationLifecycle({ ...basic, extraYears: 1 }, '2027-07-10', '2027-08-11').phase).toBe('active');
    expect(invitationLifecycle(unpaid, '2020-01-01', '2027-01-01')).toEqual({ activeUntil: null, phase: 'active', afterwards: 'ended' });
    expect(invitationLifecycle(basic, null, '2027-01-01').phase).toBe('active');
  });

  it('reads today in the wedding time zone', () => {
    const now = new Date('2027-08-10T17:30:00Z'); // 00:30 WIB on the 11th
    expect(todayIn('Asia/Jakarta', now)).toBe('2027-08-11');
    expect(todayIn('UTC', now)).toBe('2027-08-10');
    expect(daysUntil('2027-08-10', '2027-08-03')).toBe(7);
    expect(daysUntil('2027-08-10', '2027-08-12')).toBe(-2);
  });
});

describe('formatRupiah', () => {
  it('uses Indonesian thousands separators', () => {
    expect(formatRupiah(199_000)).toBe('Rp 199.000');
  });
});

describe('plan limits', () => {
  const doc = (elements: unknown[], background: Record<string, unknown> = {}) =>
    designDocumentSchema.parse({
      version: 1,
      canvas: { width: 1080 },
      theme: SAMPLE_DESIGN.theme,
      sections: [{ id: 's1', kind: 'cover', height: 1920, background, elements }],
    });
  const isVideo = (ref: string) => ref === 'asset:vid';
  const gallery = (n: number) => ({
    id: 'g', type: 'widget', x: 0, y: 0, width: 1080, height: 800,
    widget: { kind: 'gallery', images: Array.from({ length: n }, (_, i) => `asset:p${i}`) },
  });
  const gift = { id: 'gift', type: 'widget', x: 0, y: 0, width: 1080, height: 600, widget: { kind: 'gift', accounts: [{ provider: 'BCA', number: '1', holder: 'A' }] } };

  it('counts videos, gallery photos and a filled gift widget', () => {
    const usage = designUsage(
      doc([{ id: 'i', type: 'image', x: 0, y: 0, width: 100, height: 100, src: 'asset:vid' }, gallery(12), gift], { video: 'asset:vid' }),
      isVideo,
    );
    expect(usage).toEqual({ videos: 2, galleryPhotos: 12, gift: true });
  });

  it('ignores hidden elements and an empty gift widget', () => {
    const emptyGift = { ...gift, widget: { kind: 'gift', accounts: [] } };
    expect(designUsage(doc([{ ...gallery(50), hidden: true }, emptyGift]), isVideo)).toEqual({ videos: 0, galleryPhotos: 0, gift: false });
  });

  it('lists what a plan does not cover and finds the smallest plan', () => {
    const usage = { videos: 1, galleryPhotos: 12, gift: true };
    expect(planIssues(usage, 'basic')).toEqual([
      'Video latar atau video di slot foto butuh paket Premium (paket Basic hanya foto)',
      'Galeri berisi 12 foto, paket Basic maksimal 10',
      'Amplop digital butuh paket Premium',
    ]);
    expect(planIssues(usage, 'premium')).toEqual([]);
    expect(requiredPlan(usage)).toBe('premium');
    expect(requiredPlan({ videos: 0, galleryPhotos: 41, gift: false })).toBe('exclusive');
    expect(requiredPlan({ videos: 0, galleryPhotos: 3, gift: false })).toBe('basic');
  });

  it('knows which plan unlocks a feature', () => {
    expect(planFor('checkin')).toBe('exclusive');
    expect(planAllows('premium', 'mediaWishes')).toBe(true);
    expect(planAllows('basic', 'guestTools')).toBe(false);
    expect(planAllows(null, 'video')).toBe(false);
  });
});
