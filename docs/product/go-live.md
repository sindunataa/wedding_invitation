# Persiapan go-live

Status: kode siap (2026-12-05). Yang tersisa adalah keputusan dan akun di luar kode.

## Sudah ada di aplikasi

- Halaman publik yang diperiksa Midtrans saat aktivasi Production: `/harga`, `/syarat-ketentuan`,
  `/kebijakan-privasi`, `/kebijakan-refund`, `/kontak`, ditautkan dari footer landing page. Tombol
  bayar menyebut S&K dan kebijakan refund.
- Kuitansi email sekali per pesanan lunas (`Mailer.sendPaymentReceipt`), juga email reset kata sandi,
  lewat SMTP (`SMTP_URL`). Tanpa `SMTP_URL` email hanya dicetak ke log API.
- `/admin`: semua pesanan (filter status, cari kode/email/judul), total lunas bulan ini (WIB), jumlah
  tagihan menunggu. Akses lewat `ADMIN_EMAILS`.

## Perlu diputuskan atau diisi

1. **Identitas usaha** di `.env` web: `NUXT_PUBLIC_BUSINESS_NAME`, `_EMAIL`, `_WHATSAPP`, `_ADDRESS`
   (tampil di /kontak dan halaman legal).
2. **Isi S&K, privasi, dan refund**: teksnya draf awal (refund penuh untuk bayar ganda, undangan
   belum terbit ≤ 7 hari, atau gangguan > 24 jam dari kami). Baca ulang dan sesuaikan; sebaiknya
   dicek orang yang paham hukum sebelum ramai dipakai.
3. **Penyedia email**: SMTP dengan domain sendiri (SPF/DKIM) supaya kuitansi tidak masuk spam,
   lalu isi `SMTP_URL`, `MAIL_FROM`, `APP_NAME`.
4. **`ADMIN_EMAILS`** di `.env` API.
5. **Deploy**: domain, server API + Postgres, storage file (R2), HTTPS. Isi `WEB_ORIGIN`,
   `NUXT_PUBLIC_SITE_URL`, `NUXT_PUBLIC_API_BASE`, `COOKIE_DOMAIN`, `STORAGE_DRIVER=s3`.
6. **Midtrans Production**: ajukan aktivasi (data usaha, rekening, situs yang sudah live), lalu
   ganti ke kunci Production: `MIDTRANS_SERVER_KEY`, `MIDTRANS_SIGNATURE_KEY`,
   `NUXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=true`, dan Notification URL
   `https://<domain-api>/api/v1/payments/midtrans/notification`.
7. Uji sekali dengan pembayaran kecil sungguhan (mis. add-on Rp 25.000) lalu refund dari dashboard
   Midtrans untuk memastikan webhook refund ikut tercatat.
