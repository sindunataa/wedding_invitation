import type { OrderItem } from '@wedding/types';

export const MAILER = Symbol('MAILER');

export interface PasswordResetMail {
  to: string;
  name: string;
  resetUrl: string;
  expiresInMinutes: number;
}

/** Sent once an order is paid. */
export interface PaymentReceiptMail {
  to: string;
  name: string;
  orderCode: string;
  weddingTitle: string | null;
  items: OrderItem[];
  amount: number;
  paymentType: string | null;
  paidAt: Date;
  /** The wedding's Paket tab. */
  manageUrl: string | null;
}

/** Outgoing email: SMTP when SMTP_URL is set (SmtpMailer), the API log otherwise (ConsoleMailer). */
export interface Mailer {
  sendPasswordReset(mail: PasswordResetMail): Promise<void>;
  sendPaymentReceipt(mail: PaymentReceiptMail): Promise<void>;
}
