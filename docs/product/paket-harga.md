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
- **Koreksi nama mempelai/tanggal setelah bayar** — gratis 1×, berikutnya Rp 25rb (supaya satu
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

## Kunci nama/tanggal (sudah berjalan)

Begitu undangan punya paket, nama lengkap dan nama panggilan kedua mempelai serta tanggal acara
dikunci ke data saat dibayar (`checkIdentity` di `@wedding/types`, kolom `weddings.identity_lock`).

- **Gratis:** beda huruf besar/kecil, spasi, atau tanda baca; satu salah ketik (Sindu → Sindy);
  tambahan di sekitar nama (gelar: "Sindu Kaya, S.Kom."); mengisi nama yang masih kosong saat
  dibayar; menghapus acara; menambah acara di tanggal yang sudah ada.
- **Memakai 1 jatah koreksi:** nama lain, atau tanggal yang belum ada di kunci (acara dipindah atau
  ditambah di hari lain, karena itu juga memperpanjang masa aktif). Dashboard menanyakan dulu
  sebelum jatah dipakai (API menjawab 409, lalu simpan ulang dengan `?useCorrection=true`). Setelah
  koreksi, kunci pindah ke data baru.
- Setiap perubahan dibandingkan dengan kunci, bukan dengan simpanan terakhir, jadi salah ketik
  gratis tidak bisa dicicil menjadi nama lain.
- Jatah habis: API menjawab 402 dan dashboard mengarahkan ke add-on Koreksi nama/tanggal.
- Belum dikunci: judul undangan dan teks yang diketik langsung di desain (template memakai
  placeholder data, jadi umumnya ikut terkunci).

## Masa aktif dan arsip (sudah berjalan)

`invitationLifecycle` (`@wedding/types`), dihitung setiap kali undangan dibuka, tanpa cron:

- **Aktif** sampai tanggal acara terakhir + masa paket + tahun yang dibeli (tanggal terakhir ikut
  dihitung, menurut zona waktu undangan).
- **Arsip kenangan** (punya Simpan Selamanya): undangan tetap tampil, RSVP dan ucapan baru ditolak
  API (403) dan ditutup di tampilan; ucapan lama tetap terbaca.
- **Berakhir** (tanpa Simpan Selamanya): semua jalur publik menjawab 410 dan tamu melihat halaman
  "Undangan sudah berakhir". Data tidak dihapus; membeli Perpanjang 1 tahun atau Simpan Selamanya
  langsung membukanya lagi.
- Dashboard (Ringkasan dan Paket) mengingatkan 30 hari terakhir dan menjelaskan status sesudahnya.

## Link pratinjau (sudah berjalan)

Ringkasan undangan yang belum terbit punya kotak **Bagikan pratinjau**: link `/pratinjau/<token>`
(16 karakter acak) yang berlaku 7 hari, bisa dibuat ulang (link lama mati) atau dihapus. Halaman itu
diberi watermark "PRATINJAU" dan pita "belum aktif"; konfirmasi kehadiran dan ucapan dinonaktifkan,
dan tidak diindeks mesin pencari. Jadi keluarga bisa memberi pendapat sebelum bayar, tapi link ini
tidak bisa menggantikan undangan berbayar.

## Belum ada di aplikasi

Unduh arsip, pustaka lagu, undangan
akad/resepsi terpisah, domain sendiri.
