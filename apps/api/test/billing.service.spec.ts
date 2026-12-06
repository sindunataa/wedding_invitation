import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { planRank, type WeddingPlan } from '@wedding/types';
import { createHash, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { NewOrder, PaymentFacts, WeddingBillingRow } from '../src/billing/billing.repository';
import { BillingService } from '../src/billing/billing.service';
import { MidtransGateway, midtransStatus } from '../src/billing/midtrans.gateway';
import type { GatewayTransaction, PaymentGateway } from '../src/billing/payment-gateway';
import type { OrderRecord, UserRecord } from '../src/database/schema';

const OWNER = randomUUID();
const WEDDING = randomUUID();
const user = { id: OWNER, name: 'Rizky', email: 'rizky@example.com' } as UserRecord;

/** In-memory stand-in with the same surface as BillingRepository. */
class FakeBillingRepository {
  wedding: WeddingBillingRow = {
    ownerId: OWNER,
    plan: null,
    keepForever: false,
    extraYears: 0,
    identityCorrectionsLeft: 1,
    lastEventDate: '2027-07-10',
  };
  orders: OrderRecord[] = [];
  notifications: unknown[] = [];

  async findWedding(id: string) {
    return id === WEDDING ? { ...this.wedding } : undefined;
  }
  async listOrders() {
    return [...this.orders].reverse();
  }
  async findPending() {
    return this.orders.find((o) => o.status === 'pending');
  }
  async findByCode(code: string) {
    return this.orders.find((o) => o.code === code);
  }
  async findReceipt(code: string) {
    const order = this.orders.find((o) => o.code === code);
    return order && { order, email: user.email, name: user.name, weddingTitle: 'Rizky & Aisyah' };
  }
  async create(order: NewOrder) {
    const now = new Date();
    const row: OrderRecord = {
      ...order,
      id: randomUUID(),
      status: 'pending',
      snapToken: null,
      snapRedirectUrl: null,
      providerTransactionId: null,
      paymentType: null,
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.orders.push(row);
    return row;
  }
  async setCheckout(id: string, snapToken: string, snapRedirectUrl: string) {
    Object.assign(this.orders.find((o) => o.id === id)!, { snapToken, snapRedirectUrl });
  }
  async close(code: string, status: OrderRecord['status']) {
    const order = this.orders.find((o) => o.code === code);
    if (order?.status === 'pending') order.status = status;
  }
  async markRefunded(code: string) {
    const order = this.orders.find((o) => o.code === code);
    if (order?.status === 'paid') order.status = 'refunded';
  }
  async applyPayment(code: string, facts: PaymentFacts) {
    const order = this.orders.find((o) => o.code === code);
    if (!order || order.status === 'paid' || order.status === 'refunded') return false;
    Object.assign(order, { status: 'paid', paidAt: new Date(), paymentType: facts.paymentType });
    for (const item of order.items) {
      const [kind, id] = item.sku.split(':') as [string, string];
      if ((kind === 'plan' || kind === 'upgrade') && planRank(id as WeddingPlan) > planRank(this.wedding.plan)) {
        this.wedding.plan = id as WeddingPlan;
      }
      if (id === 'keep-forever') this.wedding.keepForever = true;
    }
    return true;
  }
  async logNotification(entry: unknown) {
    this.notifications.push(entry);
  }
}

class FakeGateway implements PaymentGateway {
  readonly name = 'midtrans';
  configured = true;
  transactions = new Map<string, GatewayTransaction>();
  createCheckout = vi.fn(async (req: { orderCode: string }) => ({
    token: `tok-${req.orderCode}`,
    redirectUrl: `https://pay.example/${req.orderCode}`,
  }));
  expire = vi.fn(async (code: string) => {
    const t = this.transactions.get(code);
    if (t && t.status === 'pending') t.status = 'expired';
  });
  async getTransaction(code: string) {
    return this.transactions.get(code) ?? null;
  }
  readNotification(body: unknown) {
    const b = body as { order_id: string; transaction_status: string; signature_key: string };
    return { orderCode: b.order_id, rawStatus: b.transaction_status, signatureOk: b.signature_key === 'good' };
  }
  pay(code: string, amount: number) {
    this.transactions.set(code, { status: 'paid', grossAmount: amount, paymentType: 'qris', transactionId: 'trx-1', rawStatus: 'settlement' });
  }
}

function setup() {
  const repo = new FakeBillingRepository();
  const gateway = new FakeGateway();
  const config = { get: () => 'http://localhost:3000' };
  const plans = { usage: async () => ({ videos: 1, galleryPhotos: 3, gift: false }) };
  const mailer = { sendPasswordReset: vi.fn(), sendPaymentReceipt: vi.fn(async () => undefined) };
  return { repo, gateway, mailer, service: new BillingService(repo as any, gateway, config as any, plans as any, mailer) };
}

describe('BillingService', () => {
  it('opens a checkout with the quoted items', async () => {
    const { service, repo, gateway } = setup();
    const res = await service.checkout(WEDDING, user, { plan: 'premium', addons: ['keep-forever'] });
    expect(res.order).toMatchObject({ status: 'pending', amount: 298_000 });
    expect(res.order.code).toMatch(/^UND-[0-9A-Z]{8}$/);
    expect(res.snapToken).toBe(`tok-${res.order.code}`);
    expect(gateway.createCheckout.mock.calls[0]![0]).toMatchObject({
      amount: 298_000,
      customer: { name: 'Rizky', email: 'rizky@example.com' },
      finishUrl: `http://localhost:3000/dashboard/weddings/${WEDDING}/paket?order=${res.order.code}`,
    });
    expect(repo.orders[0]!.snapToken).toBe(res.snapToken);
  });

  it('reuses the open bill for the same basket and replaces it for another', async () => {
    const { service, repo, gateway } = setup();
    const first = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
    const again = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
    expect(again.order.code).toBe(first.order.code);
    expect(gateway.createCheckout).toHaveBeenCalledTimes(1);

    const other = await service.checkout(WEDDING, user, { plan: 'premium', addons: [] });
    expect(other.order.code).not.toBe(first.order.code);
    expect(gateway.expire).toHaveBeenCalledWith(first.order.code);
    expect(repo.orders.map((o) => o.status)).toEqual(['expired', 'pending']);
  });

  it('honours an open bill that turns out to be paid before replacing it', async () => {
    const { service, repo, gateway } = setup();
    const first = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
    gateway.pay(first.order.code, 99_000);
    const upgrade = await service.checkout(WEDDING, user, { plan: 'premium', addons: [] });
    expect(repo.wedding.plan).toBe('basic');
    expect(upgrade.order.items).toEqual([{ sku: 'upgrade:premium', name: 'Upgrade ke Premium', price: 100_000 }]);
  });

  it('refuses what cannot be bought, other people’s weddings, and an unconfigured gateway', async () => {
    const { service, repo, gateway } = setup();
    repo.wedding.plan = 'premium';
    await expect(service.checkout(WEDDING, user, { plan: 'basic', addons: [] })).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(service.checkout(WEDDING, { ...user, id: randomUUID() }, { plan: 'exclusive', addons: [] })).rejects.toBeInstanceOf(NotFoundException);
    gateway.configured = false;
    await expect(service.checkout(WEDDING, user, { plan: 'exclusive', addons: [] })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  describe('notifications', () => {
    it('applies a paid order once, using the status asked from the gateway', async () => {
      const { service, repo, gateway, mailer } = setup();
      const { order } = await service.checkout(WEDDING, user, { plan: 'premium', addons: ['keep-forever'] });
      gateway.pay(order.code, 298_000);
      const body = { order_id: order.code, transaction_status: 'settlement', signature_key: 'good' };
      await service.handleNotification(body);
      await service.handleNotification(body);
      expect(repo.orders[0]).toMatchObject({ status: 'paid', paymentType: 'qris' });
      expect(repo.wedding).toMatchObject({ plan: 'premium', keepForever: true });
      expect(repo.notifications).toHaveLength(2);
      // One receipt, for the first time the order was applied.
      expect(mailer.sendPaymentReceipt).toHaveBeenCalledTimes(1);
      expect(mailer.sendPaymentReceipt).toHaveBeenCalledWith(
        expect.objectContaining({
          to: user.email,
          orderCode: order.code,
          amount: 298_000,
          weddingTitle: 'Rizky & Aisyah',
          manageUrl: `http://localhost:3000/dashboard/weddings/${WEDDING}/paket`,
        }),
      );
    });

    it('keeps the payment when the receipt cannot be sent', async () => {
      const { service, repo, gateway, mailer } = setup();
      mailer.sendPaymentReceipt.mockRejectedValueOnce(new Error('SMTP down'));
      const { order } = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
      gateway.pay(order.code, 99_000);
      await service.handleNotification({ order_id: order.code, transaction_status: 'settlement', signature_key: 'good' });
      expect(repo.orders[0]!.status).toBe('paid');
    });

    it('logs and refuses a bad signature', async () => {
      const { service, repo, gateway } = setup();
      const { order } = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
      gateway.pay(order.code, 99_000);
      const err = service.handleNotification({ order_id: order.code, transaction_status: 'settlement', signature_key: 'bad' });
      await expect(err).rejects.toBeInstanceOf(ForbiddenException);
      expect(repo.notifications).toHaveLength(1);
      expect(repo.wedding.plan).toBeNull();
    });

    it('does not apply a payment whose amount differs', async () => {
      const { service, repo, gateway } = setup();
      const { order } = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
      gateway.pay(order.code, 1_000);
      await service.handleNotification({ order_id: order.code, transaction_status: 'settlement', signature_key: 'good' });
      expect(repo.orders[0]!.status).toBe('pending');
      expect(repo.wedding.plan).toBeNull();
    });

    it('acknowledges orders it does not know', async () => {
      const { service } = setup();
      await expect(
        service.handleNotification({ order_id: 'payment_notif_test_x', transaction_status: 'settlement', signature_key: 'good' }),
      ).resolves.toBeUndefined();
    });
  });

  it('refreshes an open order from the gateway when the buyer asks for it', async () => {
    const { service, repo, gateway } = setup();
    const { order } = await service.checkout(WEDDING, user, { plan: 'basic', addons: [] });
    expect((await service.getOrder(order.code, OWNER)).status).toBe('pending');
    gateway.pay(order.code, 99_000);
    expect((await service.getOrder(order.code, OWNER)).status).toBe('paid');
    expect(repo.wedding.plan).toBe('basic');
    await expect(service.getOrder(order.code, randomUUID())).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reports billing with the active-until date', async () => {
    const { service, repo } = setup();
    repo.wedding.plan = 'premium';
    const res = await service.getBilling(WEDDING, OWNER);
    expect(res.billing).toMatchObject({ plan: 'premium', activeUntil: '2028-07-10' });
    expect(res).toMatchObject({ requiredPlan: 'premium', issues: [] });
    repo.wedding.plan = 'basic';
    expect((await service.getBilling(WEDDING, OWNER)).issues).toEqual([
      'Video latar atau video di slot foto butuh paket Premium (paket Basic hanya foto)',
    ]);
    expect(res.billing).not.toHaveProperty('ownerId');
  });
});

describe('MidtransGateway', () => {
  const KEY = 'SB-Mid-server-test';
  const keys = { serverKey: KEY, production: false };
  const base = { order_id: 'UND-1', status_code: '200', gross_amount: '99000.00', transaction_status: 'settlement' };
  const sign = (key: string) => createHash('sha512').update(`UND-120099000.00${key}`).digest('hex');

  it('checks the notification signature', () => {
    const gateway = new MidtransGateway(keys);
    expect(gateway.readNotification({ ...base, signature_key: sign(KEY) })).toEqual({
      orderCode: 'UND-1',
      rawStatus: 'settlement',
      signatureOk: true,
    });
    expect(gateway.readNotification({ ...base, signature_key: 'x'.repeat(128) })!.signatureOk).toBe(false);
    expect(gateway.readNotification({ nope: true })).toBeNull();
  });

  it('checks the signature with the signature secret key once it differs from the server key', () => {
    const gateway = new MidtransGateway({ ...keys, signatureKey: 'sig-secret' });
    expect(gateway.readNotification({ ...base, signature_key: sign('sig-secret') })!.signatureOk).toBe(true);
    expect(gateway.readNotification({ ...base, signature_key: sign(KEY) })!.signatureOk).toBe(false);
  });

  it('maps Midtrans statuses', () => {
    expect(midtransStatus('settlement')).toBe('paid');
    expect(midtransStatus('capture', 'accept')).toBe('paid');
    expect(midtransStatus('capture', 'challenge')).toBe('pending');
    expect(midtransStatus('expire')).toBe('expired');
    expect(midtransStatus('deny')).toBe('failed');
    expect(midtransStatus('refund')).toBe('refunded');
    expect(midtransStatus('partial_refund')).toBe('paid');
  });

  it('sends a Snap request with Basic auth to the Sandbox host', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ token: 't', redirect_url: 'https://r' }), { status: 201 }));
    const gateway = new MidtransGateway(keys, fetchFn as unknown as typeof fetch);
    const session = await gateway.createCheckout({
      orderCode: 'UND-1',
      amount: 99_000,
      items: [{ sku: 'plan:basic', name: 'Paket Basic', price: 99_000 }],
      customer: { name: 'Rizky', email: 'r@example.com' },
      expiresAt: new Date(Date.now() + 24 * 3_600_000),
      finishUrl: 'http://localhost:3000/x',
    });
    expect(session).toEqual({ token: 't', redirectUrl: 'https://r' });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://app.sandbox.midtrans.com/snap/v1/transactions');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from(`${KEY}:`).toString('base64')}`);
    expect(JSON.parse(init.body as string)).toMatchObject({
      transaction_details: { order_id: 'UND-1', gross_amount: 99_000 },
      item_details: [{ id: 'plan:basic', price: 99_000, quantity: 1 }],
      expiry: { unit: 'minutes', duration: 1440 },
    });
  });

  it('treats an unknown transaction as not started', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ status_code: '404' }), { status: 404 }));
    const gateway = new MidtransGateway(keys, fetchFn as unknown as typeof fetch);
    await expect(gateway.getTransaction('UND-1')).resolves.toBeNull();
    await expect(gateway.expire('UND-1')).resolves.toBeUndefined();
  });
});
