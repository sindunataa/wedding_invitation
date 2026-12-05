import type { OrderStatus } from '@wedding/types';
import { createHash, timingSafeEqual } from 'node:crypto';
import {
  type CheckoutRequest,
  type CheckoutSession,
  type GatewayTransaction,
  type PaymentGateway,
  PaymentGatewayError,
  type VerifiedNotification,
} from './payment-gateway';

const HOSTS = {
  sandbox: { snap: 'https://app.sandbox.midtrans.com', api: 'https://api.sandbox.midtrans.com' },
  production: { snap: 'https://app.midtrans.com', api: 'https://api.midtrans.com' },
} as const;

/** Midtrans limits item ids and names to 50 characters. */
const clip = (text: string) => (text.length > 50 ? `${text.slice(0, 49)}…` : text);

/**
 * Midtrans transaction_status (+ fraud_status for cards) to our order status.
 * https://docs.midtrans.com/docs/https-notification-webhooks
 */
export function midtransStatus(transactionStatus: string, fraudStatus?: string): OrderStatus {
  switch (transactionStatus) {
    case 'settlement':
      return 'paid';
    case 'capture':
      // Card payments: "challenge" waits for a manual review in the dashboard.
      return fraudStatus === 'accept' || fraudStatus === undefined ? 'paid' : fraudStatus === 'deny' ? 'failed' : 'pending';
    case 'expire':
      return 'expired';
    case 'cancel':
    case 'deny':
    case 'failure':
      return 'failed';
    case 'refund':
    case 'chargeback':
      return 'refunded';
    // Part of the money went back: the purchase still stands.
    case 'partial_refund':
    case 'partial_chargeback':
      return 'paid';
    default:
      return 'pending';
  }
}

interface MidtransStatusBody {
  status_code?: string;
  status_message?: string;
  order_id?: string;
  transaction_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  gross_amount?: string;
  payment_type?: string;
  signature_key?: string;
}

export interface MidtransKeys {
  /** Authorizes API calls (Snap, status, expire). */
  serverKey: string | undefined;
  /**
   * Signs notifications. Since 28 Oct 2026 Midtrans keeps it apart from the server key: equal until
   * a new server key is generated, different after. Unset = the server key (accounts never rotated).
   */
  signatureKey?: string | undefined;
  production: boolean;
}

export class MidtransGateway implements PaymentGateway {
  readonly name = 'midtrans';
  private readonly hosts: (typeof HOSTS)[keyof typeof HOSTS];
  private readonly serverKey: string | undefined;
  private readonly signatureKey: string | undefined;

  constructor(
    keys: MidtransKeys,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.serverKey = keys.serverKey;
    this.signatureKey = keys.signatureKey ?? keys.serverKey;
    this.hosts = keys.production ? HOSTS.production : HOSTS.sandbox;
  }

  get configured(): boolean {
    return Boolean(this.serverKey);
  }

  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    const minutes = Math.max(5, Math.round((request.expiresAt.getTime() - Date.now()) / 60_000));
    const body = {
      transaction_details: { order_id: request.orderCode, gross_amount: request.amount },
      item_details: request.items.map((item) => ({
        id: clip(item.sku),
        name: clip(item.name),
        price: item.price,
        quantity: 1,
      })),
      customer_details: { first_name: clip(request.customer.name), email: request.customer.email },
      // Both the payment page and the chosen method (VA number, QRIS) end with the order.
      page_expiry: { duration: minutes, unit: 'minutes' },
      expiry: { duration: minutes, unit: 'minutes' },
      callbacks: { finish: request.finishUrl },
    };
    const res = await this.call(`${this.hosts.snap}/snap/v1/transactions`, { method: 'POST', body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
    if (!res.ok || !json.token || !json.redirect_url) {
      throw new PaymentGatewayError(`Midtrans Snap ${res.status}: ${json.error_messages?.join('; ') ?? 'no token'}`, res.status);
    }
    return { token: json.token, redirectUrl: json.redirect_url };
  }

  async getTransaction(orderCode: string): Promise<GatewayTransaction | null> {
    const res = await this.call(`${this.hosts.api}/v2/${encodeURIComponent(orderCode)}/status`, { method: 'GET' });
    const json = (await res.json().catch(() => ({}))) as MidtransStatusBody;
    // Midtrans answers "not found" with HTTP 404 or with status_code "404" in a 200 body.
    if (res.status === 404 || json.status_code === '404') return null;
    if (!res.ok || !json.transaction_status) {
      throw new PaymentGatewayError(`Midtrans status ${res.status}: ${json.status_message ?? 'no status'}`, res.status);
    }
    return {
      status: midtransStatus(json.transaction_status, json.fraud_status),
      grossAmount: Math.round(Number(json.gross_amount ?? 0)),
      paymentType: json.payment_type ?? null,
      transactionId: json.transaction_id ?? null,
      rawStatus: json.transaction_status,
    };
  }

  async expire(orderCode: string): Promise<void> {
    const res = await this.call(`${this.hosts.api}/v2/${encodeURIComponent(orderCode)}/expire`, { method: 'POST' });
    const json = (await res.json().catch(() => ({}))) as MidtransStatusBody;
    // 407 = expired now; 404 = no transaction yet (payment method not chosen);
    // 412 = can no longer be changed (already paid or closed): the caller re-reads the status.
    if (['200', '407', '404', '412'].includes(json.status_code ?? '') || res.status === 404) return;
    throw new PaymentGatewayError(`Midtrans expire ${res.status}: ${json.status_message ?? 'failed'}`, res.status);
  }

  readNotification(body: unknown): VerifiedNotification | null {
    const n = body as MidtransStatusBody | null;
    if (!n || typeof n.order_id !== 'string' || typeof n.transaction_status !== 'string') return null;
    return {
      orderCode: n.order_id,
      rawStatus: n.transaction_status,
      signatureOk: this.signatureOk(n),
    };
  }

  /** SHA512(order_id + status_code + gross_amount + signature secret key), as Midtrans signs notifications. */
  private signatureOk(n: MidtransStatusBody): boolean {
    if (!this.signatureKey || !n.signature_key || !n.status_code || !n.gross_amount) return false;
    const expected = createHash('sha512')
      .update(`${n.order_id}${n.status_code}${n.gross_amount}${this.signatureKey}`)
      .digest('hex');
    const given = Buffer.from(n.signature_key, 'utf8');
    const want = Buffer.from(expected, 'utf8');
    return given.length === want.length && timingSafeEqual(given, want);
  }

  private async call(url: string, init: { method: string; body?: string }): Promise<Response> {
    if (!this.serverKey) throw new PaymentGatewayError('Midtrans is not configured');
    try {
      return await this.fetchFn(url, {
        ...init,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Basic ${Buffer.from(`${this.serverKey}:`).toString('base64')}`,
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new PaymentGatewayError(`Midtrans unreachable: ${(err as Error).message}`);
    }
  }
}
