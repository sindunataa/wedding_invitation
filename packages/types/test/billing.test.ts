import { describe, expect, it } from 'vitest';
import { checkoutSchema, formatRupiah, planActiveUntil, quoteOrder, type WeddingBilling } from '../src';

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

describe('formatRupiah', () => {
  it('uses Indonesian thousands separators', () => {
    expect(formatRupiah(199_000)).toBe('Rp 199.000');
  });
});
