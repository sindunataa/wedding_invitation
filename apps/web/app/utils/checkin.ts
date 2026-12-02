import QRCode from 'qrcode';
import { CHECKIN_PASS_PATH } from '@wedding/types';

/** What a guest's QR encodes: the pass page, so a phone camera opens something sensible. */
export function checkinPassUrl(origin: string, code: string): string {
  return `${origin}${CHECKIN_PASS_PATH}${code}`;
}

/** Saves the QR as a PNG (for guests who want it in their gallery). */
export async function downloadCheckinQr(text: string, fileName: string): Promise<void> {
  const url = await QRCode.toDataURL(text, { width: 720, margin: 2, errorCorrectionLevel: 'M' });
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'qr-hadir'}.png`;
  a.click();
}

const timeFormat = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const dateTimeFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

/** "11.02" (today's check-ins) */
export const checkinTime = (iso: string) => timeFormat.format(new Date(iso));
export const checkinDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
