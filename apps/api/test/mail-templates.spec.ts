import { describe, expect, it } from 'vitest';
import { paymentReceiptContent } from '../src/mail/templates';

describe('paymentReceiptContent', () => {
  const mail = {
    to: 'rizky@example.com',
    name: 'Rizky <script>',
    orderCode: 'UND-AB12CD34',
    weddingTitle: 'Rizky & Aisyah',
    items: [
      { sku: 'plan:premium', name: 'Paket Premium', price: 199_000 },
      { sku: 'addon:keep-forever', name: 'Simpan Selamanya', price: 99_000 },
    ],
    amount: 298_000,
    paymentType: 'qris',
    paidAt: new Date('2026-12-05T11:03:34Z'),
    manageUrl: 'http://localhost:3000/dashboard/weddings/w/paket',
  };

  it('lists the order in text and HTML, with the time in WIB', () => {
    const content = paymentReceiptContent('Undangan Studio', mail);
    expect(content.subject).toBe('Pembayaran UND-AB12CD34 diterima');
    expect(content.text).toContain('- Paket Premium: Rp 199.000');
    expect(content.text).toContain('Total        : Rp 298.000');
    expect(content.text).toContain('Metode       : QRIS');
    expect(content.text).toContain('18.03 WIB');
    expect(content.html).toContain('Kelola paket');
  });

  it('escapes what users typed', () => {
    const { html } = paymentReceiptContent('Undangan Studio', mail);
    expect(html).toContain('Rizky &lt;script&gt;');
    expect(html).toContain('Rizky &amp; Aisyah');
    expect(html).not.toContain('<script>');
  });
});
