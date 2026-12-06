import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type BillingResponse,
  type CheckoutInput,
  type CheckoutResponse,
  type OrderDto,
  type OrderStatus,
  planActiveUntil,
  planIssues,
  quoteOrder,
  requiredPlan,
} from '@wedding/types';
import { randomBytes } from 'node:crypto';
import type { Env } from '../config/env';
import { isUniqueViolation } from '../database/errors';
import type { OrderRecord, UserRecord } from '../database/schema';
import { MAILER, type Mailer } from '../mail/mailer';
import { PlansService } from '../plans/plans.service';
import { BillingRepository } from './billing.repository';
import { type GatewayTransaction, PAYMENT_GATEWAY, type PaymentGateway } from './payment-gateway';

const NOT_FOUND = 'Undangan tidak ditemukan';
/** How long a bill can be paid. */
export const ORDER_TTL_MS = 24 * 60 * 60 * 1000;

/** Crockford base32 (no I, L, O, U): readable over the phone to support. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function generateOrderCode(): string {
  let code = 'UND-';
  for (const byte of randomBytes(8)) code += CROCKFORD[byte % 32];
  return code;
}

export function toOrderDto(order: OrderRecord): OrderDto {
  return {
    code: order.code,
    status: order.status as OrderStatus,
    amount: order.amount,
    items: order.items,
    paymentType: order.paymentType,
    expiresAt: order.expiresAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
  };
}

const sameItems = (a: OrderRecord['items'], b: OrderRecord['items']) =>
  JSON.stringify(a.map((i) => [i.sku, i.price])) === JSON.stringify(b.map((i) => [i.sku, i.price]));

@Injectable()
export class BillingService {
  private readonly logger = new Logger('Billing');

  constructor(
    private readonly repo: BillingRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
    private readonly plans: PlansService,
    @Inject(MAILER) private readonly mailer: Mailer,
  ) {}

  async getBilling(weddingId: string, ownerId: string): Promise<BillingResponse> {
    await this.ownedWedding(weddingId, ownerId);
    // Catch up on a payment whose notification has not arrived (or cannot reach a dev machine).
    const pending = await this.repo.findPending(weddingId);
    if (pending) await this.syncQuietly(pending);
    const wedding = (await this.repo.findWedding(weddingId))!;
    const { ownerId: _owner, lastEventDate, ...billing } = wedding;
    const usage = await this.plans.usage(weddingId);
    return {
      billing: { ...billing, activeUntil: planActiveUntil(billing.plan, lastEventDate, billing.extraYears) },
      requiredPlan: requiredPlan(usage),
      issues: billing.plan ? planIssues(usage, billing.plan) : [],
      orders: (await this.repo.listOrders(weddingId)).map(toOrderDto),
    };
  }

  async checkout(weddingId: string, user: UserRecord, input: CheckoutInput): Promise<CheckoutResponse> {
    if (!this.gateway.configured) {
      throw new ServiceUnavailableException('Pembayaran belum disiapkan di server. Hubungi admin.');
    }
    let wedding = await this.ownedWedding(weddingId, user.id);

    // One open bill per wedding: the same basket reuses it, a different one replaces it.
    const pending = await this.repo.findPending(weddingId);
    if (pending) {
      const quote = quoteOrder(wedding, input);
      if ('items' in quote && pending.snapToken && pending.snapRedirectUrl && sameItems(pending.items, quote.items)
        && pending.expiresAt.getTime() - Date.now() > 10 * 60_000) {
        return { order: toOrderDto(pending), snapToken: pending.snapToken, redirectUrl: pending.snapRedirectUrl };
      }
      if ((await this.closePending(pending)) === 'paid') {
        wedding = await this.ownedWedding(weddingId, user.id);
      }
    }

    const quote = quoteOrder(wedding, input);
    if ('error' in quote) throw new UnprocessableEntityException(quote.error);

    const expiresAt = new Date(Date.now() + ORDER_TTL_MS);
    let order: OrderRecord;
    try {
      order = await this.createOrder({ weddingId, userId: user.id, amount: quote.amount, items: quote.items, expiresAt });
    } catch (err) {
      if (isUniqueViolation(err, 'orders_one_pending_per_wedding')) {
        throw new ConflictException('Tagihan lain sedang dibuat untuk undangan ini. Coba lagi sebentar.');
      }
      throw err;
    }

    try {
      const session = await this.gateway.createCheckout({
        orderCode: order.code,
        amount: order.amount,
        items: order.items,
        customer: { name: user.name, email: user.email },
        expiresAt,
        finishUrl: `${this.config.get('WEB_ORIGIN', { infer: true })}/dashboard/weddings/${weddingId}/paket?order=${order.code}`,
      });
      await this.repo.setCheckout(order.id, session.token, session.redirectUrl);
      return { order: toOrderDto(order), snapToken: session.token, redirectUrl: session.redirectUrl };
    } catch (err) {
      this.logger.error(`Checkout ${order.code} failed: ${(err as Error).message}`);
      await this.repo.close(order.code, 'failed');
      throw new BadGatewayException('Halaman pembayaran gagal dibuka. Coba lagi beberapa saat lagi.');
    }
  }

  /** The buyer's own order, refreshed from the gateway while it is still open. */
  async getOrder(code: string, userId: string): Promise<OrderDto> {
    const order = await this.repo.findByCode(code);
    if (!order || order.userId !== userId) throw new NotFoundException('Pesanan tidak ditemukan');
    if (order.status === 'pending') {
      await this.syncQuietly(order);
      return toOrderDto((await this.repo.findByCode(code))!);
    }
    return toOrderDto(order);
  }

  /**
   * Gateway notification. Logged as received; acted on only with a valid signature, and then on
   * the status the gateway reports when asked again, never on the body alone.
   */
  async handleNotification(body: unknown): Promise<void> {
    const notification = this.gateway.readNotification(body);
    if (!notification) throw new BadRequestException('Notifikasi tidak dikenal');
    await this.repo.logNotification({
      orderCode: notification.orderCode.slice(0, 100),
      provider: this.gateway.name,
      providerStatus: notification.rawStatus.slice(0, 50),
      signatureOk: notification.signatureOk,
      payload: body,
    });
    if (!notification.signatureOk) {
      this.logger.warn(`Notification with a bad signature for ${notification.orderCode} (is MIDTRANS_SIGNATURE_KEY set?)`);
      throw new ForbiddenException('Tanda tangan tidak valid');
    }
    const order = await this.repo.findByCode(notification.orderCode);
    // Not ours (e.g. a dashboard test notification): acknowledge so the gateway stops retrying.
    if (!order) return;
    const transaction = await this.gateway.getTransaction(order.code);
    if (transaction) await this.apply(order, transaction);
  }

  // ------------------------------------------------------------------ helpers

  private async ownedWedding(weddingId: string, ownerId: string) {
    const wedding = await this.repo.findWedding(weddingId);
    if (!wedding || wedding.ownerId !== ownerId) throw new NotFoundException(NOT_FOUND);
    return wedding;
  }

  private async createOrder(data: Omit<Parameters<BillingRepository['create']>[0], 'code' | 'provider'>) {
    const make = () => this.repo.create({ ...data, code: generateOrderCode(), provider: this.gateway.name });
    try {
      return await make();
    } catch (err) {
      // A code collision (40 bits) is very unlikely; one retry with a fresh code is plenty.
      if (!isUniqueViolation(err, 'orders_code_unique')) throw err;
      return make();
    }
  }

  /** Ends an open bill before a new one. Reports 'paid' when it turns out to have been paid. */
  private async closePending(order: OrderRecord): Promise<'paid' | 'closed'> {
    const before = await this.gateway.getTransaction(order.code);
    if (before?.status === 'paid') {
      await this.apply(order, before);
      return 'paid';
    }
    await this.gateway.expire(order.code);
    // Paid in the moment between the two calls? Then honour it.
    const after = await this.gateway.getTransaction(order.code);
    if (after?.status === 'paid') {
      await this.apply(order, after);
      return 'paid';
    }
    await this.repo.close(order.code, 'expired');
    return 'closed';
  }

  private async syncQuietly(order: OrderRecord): Promise<void> {
    try {
      const transaction = this.gateway.configured ? await this.gateway.getTransaction(order.code) : null;
      if (transaction) await this.apply(order, transaction);
      else if (order.expiresAt.getTime() < Date.now()) await this.repo.close(order.code, 'expired');
    } catch (err) {
      this.logger.warn(`Could not refresh ${order.code}: ${(err as Error).message}`);
    }
  }

  /** Once per paid order (applyPayment answers true only the first time). A failed send is logged, not retried. */
  private async sendReceipt(code: string): Promise<void> {
    try {
      const receipt = await this.repo.findReceipt(code);
      const paidAt = receipt?.order.paidAt;
      if (!receipt || !paidAt) return;
      const { order } = receipt;
      const web = this.config.get('WEB_ORIGIN', { infer: true });
      await this.mailer.sendPaymentReceipt({
        to: receipt.email,
        name: receipt.name,
        orderCode: order.code,
        weddingTitle: receipt.weddingTitle,
        items: order.items,
        amount: order.amount,
        paymentType: order.paymentType,
        paidAt,
        manageUrl: order.weddingId ? `${web}/dashboard/weddings/${order.weddingId}/paket` : null,
      });
    } catch (err) {
      this.logger.error(`Receipt for ${code} not sent: ${(err as Error).message}`);
    }
  }

  private async apply(order: OrderRecord, transaction: GatewayTransaction): Promise<void> {
    const facts = { paymentType: transaction.paymentType, transactionId: transaction.transactionId };
    switch (transaction.status) {
      case 'paid':
        if (transaction.grossAmount !== order.amount) {
          this.logger.error(`${order.code}: paid ${transaction.grossAmount}, expected ${order.amount}; not applied`);
          return;
        }
        if (await this.repo.applyPayment(order.code, facts)) {
          this.logger.log(`${order.code} paid (${transaction.paymentType ?? '?'})`);
          await this.sendReceipt(order.code);
        }
        return;
      case 'expired':
      case 'failed':
        await this.repo.close(order.code, transaction.status, facts);
        return;
      case 'refunded':
        await this.repo.markRefunded(order.code);
        await this.repo.close(order.code, 'refunded', facts);
        return;
      case 'pending':
        return;
    }
  }
}
