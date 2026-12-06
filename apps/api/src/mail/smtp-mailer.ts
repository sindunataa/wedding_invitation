import { Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type { Mailer, PasswordResetMail, PaymentReceiptMail } from './mailer';
import { type MailContent, passwordResetContent, paymentReceiptContent } from './templates';

/** Sends through an SMTP server (SMTP_URL, e.g. smtps://user:pass@smtp.example.com:465). */
export class SmtpMailer implements Mailer {
  private readonly logger = new Logger('Mail');
  private readonly transport: Transporter;

  constructor(
    smtpUrl: string,
    private readonly from: string,
    private readonly appName: string,
    transport?: Transporter,
  ) {
    this.transport = transport ?? createTransport(smtpUrl);
  }

  sendPasswordReset(mail: PasswordResetMail): Promise<void> {
    return this.send(mail.to, passwordResetContent(this.appName, mail));
  }

  sendPaymentReceipt(mail: PaymentReceiptMail): Promise<void> {
    return this.send(mail.to, paymentReceiptContent(this.appName, mail));
  }

  private async send(to: string, content: MailContent): Promise<void> {
    await this.transport.sendMail({ from: this.from, to, ...content });
    this.logger.log(`Sent "${content.subject}" to ${to}`);
  }
}
