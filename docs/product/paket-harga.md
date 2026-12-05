# Paket, harga, dan add-on

- Status: disepakati 2026-12-05. Paket, add-on, dan pembayaran Midtrans dibuat di Phase 10
  (lihat README); pembatas fitur per paket dan mode arsip menyusul.
- Model: bayar per undangan saat publish. Mendesain dan pratinjau gratis.

## Paket

| Paket | Harga | Masa aktif link |
|---|---|---|
| Coba | Rp 0 | Draf + pratinjau berwatermark, tidak bisa dipublikasikan |
| Basic | Rp 99.000 | Sampai 1 bulan setelah tanggal acara |
| Premium | Rp 199.000 | Sampai 1 tahun setelah tanggal acara |
| Eksklusif | Rp 349.000 | Sampai 2 tahun setelah tanggal acara |

Masa aktif dihitung dari tanggal acara, bukan tanggal bayar. Harga promo peluncuran boleh
dipakai (mis. Premium coret Rp 249rb jadi Rp 199rb).

- **Basic:** semua template dan editor; RSVP, ucapan, hitung mundur, peta; daftar tamu dengan
  link pribadi per tamu (tamu tanpa batas); galeri maks. 10 foto; musik latar (upload lagu
  sendiri; belum ada pustaka lagu); tanpa watermark.
- **Premium:** Basic + video latar / video di slot foto; galeri maks. 40 foto; amplop digital;
  ucapan suara/video; kirim link per tamu via WhatsApp; ekspor CSV tamu dan RSVP.
- **Eksklusif:** Premium + buku tamu digital di lokasi (QR check-in, meja penerima tamu, layar
  sambutan, catatan souvenir dan angpao, ekspor kehadiran); galeri tanpa batas; bantuan
  prioritas.

Ketiga paket bisa diluncurkan sekaligus: fitur pembeda Premium dan Eksklusif sudah ada di
aplikasi. Yang perlu dibuat hanya pembatasnya per paket.

## Add-on

- **Simpan Selamanya** — Rp 79–99rb sekali bayar, bisa dibeli dari paket mana pun dan kapan saja
  sebelum masa aktif habis. Setelah masa aktif, undangan menjadi **arsip**:
  - tampilan, foto, musik, dan ucapan yang sudah masuk tetap bisa dibuka;
  - RSVP, ucapan baru, dan amplop digital ditutup;
  - video dikompres ke resolusi lebih kecil.
  Di S&K: "aktif selama layanan beroperasi".
- **Unduh arsip** (untuk semua pemilik undangan berbayar): ZIP berisi foto, video, daftar
  ucapan, dan HTML undangan yang bisa dibuka offline.
- **Jasa setting oleh admin** — Rp 75–100rb.
- **Domain sendiri** — ±Rp 150rb/tahun (ikut harga domain).
- **Perpanjang masa aktif** — Rp 49rb/tahun.
- **Koreksi nama mempelai/tanggal setelah publish** — gratis 1×, berikutnya Rp 25rb (supaya satu
  pembayaran tidak dipakai untuk undangan pasangan lain).

## Biaya yang perlu dijaga

- Video adalah biaya penyimpanan terbesar: tetap maks. 40 MB per video, kuota mis. 3 video per
  undangan.
- Estimasi simpan: ±0,13 GB per undangan Premium ≈ Rp 400/tahun di object storage (mis.
  Cloudflare R2); hitung ulang setelah tempat simpan produksi dipilih.
- Biaya payment gateway ditanggung penjual (sudah masuk harga).

## Pembatas per paket (sudah berjalan)

Daftar di `PLAN_LIMITS` (`@wedding/types`), dicek di API (`PlansService`):

- **Desain** (video, jumlah foto galeri, amplop digital terisi) dicek saat publikasi dan setiap kali
  desain undangan yang sudah dipublikasikan diubah (simpan, pulihkan versi, ganti template). Draf
  bebas memakai semua fitur, jadi calon pembeli bisa mencoba dulu; tab Paket menunjukkan paket
  terkecil yang cocok dengan desainnya.
- **Ucapan suara/video**: di bawah Premium form ucapan hanya menampilkan tulisan, dan API menolak
  rekaman.
- **Buku tamu digital** (link penerima tamu, layar sambutan, check-in): hanya Eksklusif.
- **Kirim WhatsApp dan ekspor CSV**: dikunci di tampilan (fitur di browser), mulai Premium.

## Belum ada di aplikasi

Batas waktu aktif dan mode arsip, unduh arsip, kunci nama/tanggal setelah bayar (kolom jatah
koreksi sudah ada), watermark pratinjau, pustaka lagu, undangan akad/resepsi terpisah, domain
sendiri.
