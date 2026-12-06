import { formatRupiah } from '@wedding/types';
import type { PasswordResetMail, PaymentReceiptMail } from './mailer';

/** Subject, plain text and HTML of each email (Indonesian, no remote images). */
export interface MailContent {
  subject: string;
  text: string;
  html: string;
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const layout = (appName: string, body: string) => `<!doctype html>
<html lang="id"><body style="margin:0;background:#fbf8f3;font-family:Arial,Helvetica,sans-serif;color:#3e3427">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#8b7355">${escape(appName)}</p>
${body}
</div></body></html>`;

const button = (url: string, label: string) =>
  `<p><a href="${escape(url)}" style="display:inline-block;background:#5e4d38;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${escape(label)}</a></p>`;

export function passwordResetContent(appName: string, mail: PasswordResetMail): MailContent {
  return {
    subject: `Atur ulang kata sandi ${appName}`,
    text: [
      `Halo ${mail.name},`,
      '',
      `Buka tautan ini untuk membuat kata sandi baru (berlaku ${mail.expiresInMinutes} menit):`,
      mail.resetUrl,
      '',
      'Kalau kamu tidak meminta ini, abaikan email ini; kata sandimu tidak berubah.',
    ].join('\n'),
    html: layout(
      appName,
      `<p>Halo ${escape(mail.name)},</p>
<p>Klik tombol di bawah untuk membuat kata sandi baru. Tautan berlaku ${mail.expiresInMinutes} menit.</p>
${button(mail.resetUrl, 'Atur ulang kata sandi')}
<p style="color:#8b7355;font-size:13px">Kalau kamu tidak meminta ini, abaikan email ini; kata sandimu tidak berubah.</p>`,
    ),
  };
}

const PAYMENT_TYPES: Record<string, string> = {
  qris: 'QRIS',
  bank_transfer: 'Transfer bank (VA)',
  echannel: 'Mandiri Bill',
  gopay: 'GoPay',
  shopeepay: 'ShopeePay',
  credit_card: 'Kartu kredit',
};

export function paymentReceiptContent(appName: string, mail: PaymentReceiptMail): MailContent {
  const when = mail.paidAt.toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
  const method = mail.paymentType ? (PAYMENT_TYPES[mail.paymentType] ?? mail.paymentType) : '-';
  const forWedding = mail.weddingTitle ? ` untuk undangan ${mail.weddingTitle}` : '';
  return {
    subject: `Pembayaran ${mail.orderCode} diterima`,
    text: [
      `Halo ${mail.name},`,
      '',
      `Terima kasih, pembayaran${forWedding} sudah kami terima.`,
      '',
      `Kode pesanan : ${mail.orderCode}`,
      `Waktu bayar  : ${when} WIB`,
      `Metode       : ${method}`,
      ...mail.items.map((i) => `- ${i.name}: ${formatRupiah(i.price)}`),
      `Total        : ${formatRupiah(mail.amount)}`,
      '',
      ...(mail.manageUrl ? [`Kelola paket: ${mail.manageUrl}`, ''] : []),
      'Simpan email ini sebagai bukti pembayaran. Sebutkan kode pesanan bila menghubungi kami.',
    ].join('\n'),
    html: layout(
      appName,
      `<p>Halo ${escape(mail.name)},</p>
<p>Terima kasih, pembayaran${escape(forWedding)} sudah kami terima.</p>
<table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">
<tr><td style="padding:4px 0;color:#8b7355">Kode pesanan</td><td style="text-align:right;font-weight:bold">${escape(mail.orderCode)}</td></tr>
<tr><td style="padding:4px 0;color:#8b7355">Waktu bayar</td><td style="text-align:right">${escape(when)} WIB</td></tr>
<tr><td style="padding:4px 0;color:#8b7355">Metode</td><td style="text-align:right">${escape(method)}</td></tr>
${mail.items.map((i) => `<tr><td style="padding:8px 0;border-top:1px solid #f3ece0">${escape(i.name)}</td><td style="text-align:right;border-top:1px solid #f3ece0">${formatRupiah(i.price)}</td></tr>`).join('\n')}
<tr><td style="padding:8px 0;border-top:2px solid #3e3427;font-weight:bold">Total</td><td style="text-align:right;border-top:2px solid #3e3427;font-weight:bold">${formatRupiah(mail.amount)}</td></tr>
</table>
${mail.manageUrl ? button(mail.manageUrl, 'Kelola paket') : ''}
<p style="color:#8b7355;font-size:13px">Simpan email ini sebagai bukti pembayaran. Sebutkan kode pesanan bila menghubungi kami.</p>`,
    ),
  };
}
