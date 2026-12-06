import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { formatRupiah } from '@wedding/types';
import type { Env } from '../config/env';
import type { Mailer, PasswordResetMail, PaymentReceiptMail } from './mailer';

/** Without SMTP_URL: prints the email to the API log instead of sending it. */
@Injectable()
export class ConsoleMailer implements Mailer {
  private readonly logger = new Logger('Mail');

  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  async sendPasswordReset(mail: PasswordResetMail): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
      // Never leak reset links into production logs.
      this.logger.error(`No mail transport configured; password reset email to ${mail.to} NOT sent`);
      return;
    }
    this.logger.log(
      `[DEV] Reset password untuk ${mail.name} <${mail.to}> ` +
        `(berlaku ${mail.expiresInMinutes} menit): ${mail.resetUrl}`,
    );
  }

  async sendPaymentReceipt(mail: PaymentReceiptMail): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
      this.logger.error(`No mail transport configured; receipt ${mail.orderCode} to ${mail.to} NOT sent`);
      return;
    }
    this.logger.log(`[DEV] Kuitansi ${mail.orderCode} ${formatRupiah(mail.amount)} untuk ${mail.name} <${mail.to}>`);
  }
}
