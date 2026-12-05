import type { OrderItem, OrderStatus } from '@wedding/types';

/** Injection token for the configured PaymentGateway. */
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface CheckoutRequest {
  orderCode: string;
  amount: number;
  items: OrderItem[];
  customer: { name: string; email: string };
  expiresAt: Date;
  /** Where the payment page sends the buyer back to. */
  finishUrl: string;
}

export interface CheckoutSession {
  token: string;
  redirectUrl: string;
}

/** A transaction as the gateway sees it. */
export interface GatewayTransaction {
  status: OrderStatus;
  grossAmount: number;
  paymentType: string | null;
  transactionId: string | null;
  /** The gateway's own status word, for the audit log. */
  rawStatus: string;
}

export interface VerifiedNotification {
  orderCode: string;
  rawStatus: string;
  signatureOk: boolean;
}

/**
 * The payment gateway behind checkout. Midtrans today; another gateway only needs a new
 * implementation of this interface.
 */
export interface PaymentGateway {
  readonly name: string;
  /** False without credentials: checkout is unavailable, the rest of the app works. */
  readonly configured: boolean;
  createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
  /** Null while the buyer has not picked a payment method yet (the gateway has no transaction). */
  getTransaction(orderCode: string): Promise<GatewayTransaction | null>;
  /** Cancels an unpaid bill. Doing it to a bill the gateway does not know (yet) is not an error. */
  expire(orderCode: string): Promise<void>;
  /** Reads a notification body and checks its signature. Never trust the body's status by itself. */
  readNotification(body: unknown): VerifiedNotification | null;
}

export class PaymentGatewayError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}
