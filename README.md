# Undangan Studio (nama sementara)

Platform SaaS undangan pernikahan digital: editor desain bergaya Canva, template, halaman undangan
publik, manajemen tamu & RSVP.

Status: **Phase 7 — aset/foto** (upload, optimasi WebP, Media di editor, foto di undangan).
Sebelumnya: Phase 5 template, Phase 6 renderer, Phase 4 editor, Phase 3 design engine, Phase 2
kelola undangan, Phase 1 auth, Phase 0. (Phase 6 dikerjakan sebelum 5 karena galeri memakai renderer.)
Arsitektur dan keputusan: [`docs/architecture/overview.md`](docs/architecture/overview.md).

## Isi repo

```text
apps/
  web/              Nuxt 4 + Tailwind v4        http://localhost:3000
  api/              NestJS 11 + Drizzle ORM     http://localhost:3001/api/v1
packages/
  design-schema/    Design JSON: tipe + validasi Zod + helper (dipakai web & api)
  editor/           Logika editor tanpa UI: operasi elemen/section, geometri, undo/redo
  templates/        Template bawaan (Design JSON + variasi warna), diuji otomatis
  types/            Tipe request/response API
infrastructure/
  docker/           docker-compose opsional (Postgres + Redis)
docs/
  architecture/     Ringkasan arsitektur + catatan keputusan
```

## Kebutuhan

- Node.js ≥ 22.12 (dev memakai 24)
- pnpm 10: `npm i -g pnpm@10`
- PostgreSQL (di PC dev: service PostgreSQL 18, port **5433**)

## Setup pertama kali (Windows, cmd)

```bat
cd /d D:\codding\WeedingInvitations

:: 1. Dependencies
pnpm install

:: 2. Environment
copy .env.example .env
::    lalu isi password user postgres di DATABASE_URL

:: 3. Database (PostgreSQL 18 di port 5433)
"C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -p 5433 -c "CREATE DATABASE wedding_dev"

:: 4. Buat tabel
pnpm db:migrate

:: 5. Jalankan web + api
pnpm dev
```

Buka http://localhost:3000. Status API dan PostgreSQL harus hijau.
Cek API langsung: http://localhost:3001/api/v1/health (200 = sehat, 503 = ada yang mati).

## Autentikasi (Phase 1)

- Session cookie `wi_session` (httpOnly, SameSite=Lax). Di database hanya hash SHA-256 token
  yang disimpan (`sessions`). Sesi berlaku 30 hari dan diperpanjang otomatis saat dipakai.
- Password di-hash dengan argon2id.
- Semua endpoint API butuh login kecuali yang diberi `@Public()`.
- Lupa password: link berlaku 1 jam dan sekali pakai. **Di dev, email tidak dikirim. Link reset
  muncul di log API** (`[Mail] [DEV] Reset password untuk ...`).
- Rate limit per IP: login/register/reset 10×/menit, lupa password 5×/15 menit.

| Endpoint | Fungsi |
| --- | --- |
| `POST /api/v1/auth/register` | Daftar + langsung login |
| `POST /api/v1/auth/login` | Masuk |
| `POST /api/v1/auth/logout` | Keluar |
| `GET /api/v1/auth/me` | User yang sedang login |
| `POST /api/v1/auth/forgot-password` | Kirim link reset |
| `POST /api/v1/auth/reset-password` | Set password baru dari link |
| `POST /api/v1/auth/password` | Ganti password (perangkat lain dikeluarkan) |
| `PATCH /api/v1/users/me` | Ubah nama |

## Undangan (Phase 2)

- Satu akun bisa punya beberapa undangan (sementara maks. 20). Alamat publik `/{slug}` unik dan
  tidak boleh memakai kata yang dipakai aplikasi (`login`, `dashboard`, `api`, ...).
- Waktu acara disimpan sebagai tanggal + jam lokal + zona waktu undangan (WIB/WITA/WIT).
- Publikasi butuh nama lengkap kedua mempelai dan minimal satu acara. Undangan yang sudah
  dipublikasikan tidak bisa dikosongkan lagi sebelum publikasinya dibatalkan.
- Undangan draf atau milik orang lain selalu dijawab 404.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/v1/weddings` | Daftar undangan milik user |
| `POST /api/v1/weddings` | Buat undangan (panggilan mempelai + slug) |
| `GET /api/v1/weddings/slug-availability?slug=&exceptId=` | Cek alamat |
| `GET/PATCH/DELETE /api/v1/weddings/:id` | Detail, ubah judul/slug/zona waktu, hapus |
| `PUT /api/v1/weddings/:id/couple` | Simpan data mempelai |
| `PUT /api/v1/weddings/:id/events` | Simpan daftar acara (urutan = urutan array) |
| `POST /api/v1/weddings/:id/publish` / `unpublish` | Publikasi |
| `GET /api/v1/public/weddings/:slug` | Data publik (hanya yang dipublikasikan) |

## Desain (Phase 3)

- Satu Design JSON per undangan (`design_documents.document`, JSONB). Dibuat dari desain contoh
  saat tab Desain pertama kali dibuka. Setiap simpan divalidasi penuh oleh
  `@wedding/design-schema`; error menyebut path persis (`document.sections.0.elements.2...`).
- Maksimal 1 MB per desain (body JSON API dinaikkan ke 2 MB).
- **Autosave:** web menyimpan 800 ms setelah perubahan terakhir, tidak pernah dua request sekaligus.
- **Konflik:** setiap simpan membawa `revision`. Jika desain sudah disimpan dari tab/perangkat
  lain, API menjawab 409 dan editor berhenti menyimpan sampai dimuat ulang.
- **Versi:** otomatis paling sering tiap 10 menit (50 terakhir disimpan) + manual "Simpan versi"
  (maks. 100). Memulihkan versi menyimpan desain yang diganti sebagai versi otomatis dulu.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/v1/weddings/:id/design` | Muat desain (dibuat bila belum ada) |
| `PUT /api/v1/weddings/:id/design` | Simpan `{ revision, document }` |
| `GET/POST /api/v1/weddings/:id/design/versions` | Daftar / buat versi |
| `GET /api/v1/weddings/:id/design/versions/:versionId` | Isi satu versi |
| `POST /api/v1/weddings/:id/design/versions/:versionId/restore` | Pulihkan versi |

## Editor (Phase 4)

Buka dari tab **Desain** → **Buka editor** (`/editor/{id}`).

- Satu section diedit sekali waktu (kiri: daftar section/layer, tengah: kanvas, kanan: properti).
- Design JSON tetap sumber kebenaran: kanvas Fabric.js hanya menampilkan, setiap geser/ubah
  ukuran/putar/ketik dikirim balik sebagai perubahan dokumen lalu kanvas digambar ulang.
- Rotasi di sekitar titik tengah elemen (sama dengan CSS `rotate`). Tinggi teks mengikuti isi.
- Teks menampilkan data undangan (`{{couple.groom.nickname}}` → "Rizky"); klik dua kali untuk
  mengedit teks mentah lengkap dengan placeholder.
- Gambar dari tab Media (upload) atau alamat https. Multi-select, grup, snapping, crop:
  Phase 11.
- Pintasan: Ctrl+Z / Ctrl+Shift+Z (atau Ctrl+Y), Delete, Ctrl+D duplikat, panah geser 1 (Shift:
  10), Esc batal pilih, Ctrl+S simpan sekarang.

## Renderer undangan (Phase 6)

- `/{slug}` merender Design JSON sebagai HTML/CSS biasa (tanpa kanvas), di kolom selebar HP
  (maks. 480 px, di tengah pada layar lebar). Semua ukuran memakai `cqw` dari lebar kolom, jadi
  tata letaknya sama dengan editor di layar mana pun.
- Placeholder diisi dengan data yang sama seperti di editor (`buildPlaceholderData`).
  Nama tamu dari `?to=Nama` (sementara; token tamu di Phase 9). Tanpa `?to=`: "Bapak/Ibu/Saudara/i".
- Animasi elemen diputar saat section masuk layar (dimatikan bila pengguna memilih
  "kurangi gerakan" di perangkatnya). Font dari Google Fonts lewat `<head>` (ikut SSR).
- Undangan yang belum pernah dibuka di editor memakai tampilan sederhana.
- Pratinjau pemilik: `/preview/{id}` (juga untuk draf), tombol **Pratinjau** di editor dan tab
  Desain.
- `GET /api/v1/public/weddings/:slug` sekarang menyertakan `design` (atau `null`).
- Sesi login hanya dimuat oleh halaman yang membutuhkannya; halaman undangan tidak memanggil
  `/auth/me`.

## Video latar, mode slide, dan desktop terbelah

- **Video latar section** (`background.video`, `asset:<id>` berjenis video): diunggah lewat tab Media
  (MP4/MOV/WebM, maks. 40 MB, disimpan apa adanya tanpa transcoding). API membedakan video dari musik
  dalam kontainer yang sama lewat trek gambarnya (kotak `hdlr` bertipe `vide` di MP4/MOV, kode codec
  `V_VP8/V_VP9/V_AV1` di WebM). Di undangan, video diputar tanpa suara, berulang, `playsinline`, dan
  hanya saat section-nya terlihat (IntersectionObserver); foto latar jadi poster. Editor: pilih di
  panel section ("Latar foto / video") atau klik video di tab Media; ada juga lapisan gelap
  (warna + kepekatan). Kanvas editor menampilkan warna/foto saja; video tampil di pratinjau.
- **Tampilan undangan** (`presentation` di dokumen, diatur di section sampul):
  - `mode: 'slides'`: tiap section minimal satu layar (desainnya di tengah, latarnya penuh) dan
    halaman berhenti per section (CSS scroll-snap `y mandatory` + `scroll-snap-stop: always`);
    section yang lebih tinggi dari layar tetap bisa di-scroll. Penghitung "3 / 12" di bawah.
  - `mode: 'horizontal'` ("Geser ke samping"): tamu tetap scroll ke bawah, tapi section berjajar
    ke samping dan bergeser dari kanan. Satu timeline GSAP (ScrollTrigger `scrub`) di
    `Renderer.vue` (`buildTrack`): jendela setinggi layar menempel (sticky) di atas "landasan"
    setinggi total jarak geser; section yang lebih tinggi dari layar di-scroll ke bawah dulu, lalu
    section berikutnya masuk. Scroll berhenti di batas section (snap); animasi masuk dipicu saat
    section ~70% masuk; parallax dimatikan. Menu navigasi memakai `data-scroll-at` yang dicatat
    Renderer. Pengunjung dengan *reduced motion* atau bila GSAP gagal dimuat: kembali scroll biasa.
  - `desktop: 'split'` (lebar ≥ 960px): panel foto/video besar di kiri (sticky) dengan nama dan
    tanggal, undangan 480px di kanan. Media panel: `sideMedia`, atau latar sampul, atau gradasi tema.
  - Template boleh punya `presentation` bawaan (Sinema: slide + terbelah). Saat ganti template,
    pengaturan ikut template baru kecuali mempelai sudah mengubahnya sendiri.

## Kehadiran (check-in QR)

- Setiap tamu punya `checkin_code` (12 karakter, terpisah dari token link pribadi). Undangan pribadi
  menampilkan tombol **QR Hadir**; QR berisi `<situs>/hadir/<kode>` (dibuka kamera HP biasa = halaman
  kartu hadir, bukan RSVP).
- Mempelai membuat **link penerima tamu** di tab **Kehadiran**: `/penerima/<token>` + PIN 6 angka
  (token disimpan sebagai SHA-256, PIN argon2; ditampilkan sekali). Berlaku sampai akhir hari setelah
  acara terakhir (zona waktu undangan) atau tanggal pilihan; bisa dicabut (sesi HP ikut keluar).
- Penerima tamu (tanpa akun, cookie `wi_usher`) memindai QR (BarcodeDetector bawaan atau jsQR),
  mencari nama, mencatat **tamu baru** (masuk daftar tamu dan langsung hadir), mengoreksi jumlah
  orang, atau membatalkan check-in. Scan ulang tidak menghitung dua kali.
- Tabel: `guest_checkins` (satu baris per tamu, `checked_in_at` dari waktu scan perangkat bila
  masuk akal), `usher_accesses`, `usher_sessions` (migrasi `0008_guest_checkins`).
- **Realtime** (socket.io, namespace `/live` di origin API): setiap check-in, koreksi jumlah, dan
  pembatalan langsung muncul di tab Kehadiran dan di semua HP penerima tamu (badge **Live**). Koneksi
  diautentikasi dengan cookie yang sama: mempelai (login + pemilik undangan) atau sesi `wi_usher`.
  Klien tidak mengirim apa pun lewat socket; perubahan tetap lewat HTTP, socket hanya menyiarkan
  (`CheckinEvents` → `LiveGateway` → room `wedding:<id>`). Setiap (re)connect mengambil snapshot
  lewat HTTP; saat terputus, dashboard dan HP memuat ulang tiap 30 detik. Mencabut link penerima tamu
  langsung memutus HP-nya. Satu instance API: bus in-memory; bila API diperbanyak, pasang Redis
  adapter socket.io.
- **Souvenir & amplop** (opsional, tab Kehadiran → Meja tamu): penerima tamu mencatat jumlah souvenir
  (bisa otomatis 1 saat check-in), jumlah amplop, dan catatan kado per tamu; ringkasan menampilkan
  souvenir keluar/sisa (bila stok diisi), total amplop, dan kado. Daftar hadir bisa diunduh sebagai
  CSV. Tabel `checkin_settings` + kolom `souvenir_qty`, `angpao_qty`, `gift_note` (migrasi
  `0009_checkin_desk`).
- **Layar Sapa** (`/layar/<token>`): link rahasia tanpa PIN untuk TV/laptop di venue; setiap tamu
  yang check-in disapa dengan nama (warna dan huruf undangan, antrean beberapa detik per tamu),
  saat kosong menampilkan nama mempelai, tanggal, dan jumlah tamu hadir. Socket layar hanya menerima
  nama, grup, dan jumlah orang (room terpisah `screen:<id>`). Membuat link baru atau menghapusnya
  langsung menghentikan layar lama. Wake Lock menjaga layar tetap menyala.
- **Antrean offline** di HP penerima tamu: daftar tamu (termasuk kode QR) disimpan di HP, sehingga
  scan QR, cari nama, dan tamu baru tetap jalan tanpa sinyal; check-in disimpan di localStorage dan
  dikirim otomatis saat online (urut, berhenti bila masih offline). Setiap request membawa
  `clientRef` (kolom unik `client_ref`), jadi pengiriman ulang tidak pernah dihitung dua kali.
- Kamera butuh HTTPS di HP (localhost dikecualikan).

## Template (Phase 5)

| Template | Kategori | Variasi | Ciri |
| --- | --- | --- | --- |
| Tajuk | Editorial minimalis | Gading Toska, Bata, Sage, Tinta | Poster editorial: satu kata raksasa Inter Tight yang rapat, panel foto bersudut bulat di bawahnya, tanda tangan Mrs Saint Delafield, kolom teks sempit, cetakan kecil di kaki halaman; mode geser |
| Bingkai | Editorial minimalis | Zaitun, Senja, Kabut, Malam | Bingkai kertas di atas warna atau foto penuh, kata Bodoni Moda besar yang bagian bawahnya tertutup jendela foto, label Outfit di pojok, barcode; mode geser + desktop terbelah |
| Titik | Editorial minimalis | Bukit, Langit, Pasir, Arang | Satu kata Outfit tebal huruf kecil bertitik per halaman ("nikah.", "akad.", "doa."), garis tepi tipis, header tiga kolom, lingkaran garis, kotak warna tema; mode geser |
| Kisah | Editorial minimalis | Laut Film, Danau, Senja, Kabut | Foto bernuansa film dengan grain, Instrument Serif berpadu satu kata Yellowtail, judul bertumpuk dengan garis kilau, label bergaris, tag pil; mode geser + desktop terbelah |
| Rebah | Editorial minimalis | Senja Kabur, Malam, Ladang, Pagi | Sampul dan penutup seperti poster mendatar yang diputar 90°: Great Vibes berpadu Inter Tight tebal huruf kecil, label di sepanjang tepi; kata besar berdiri di tepi kiri halaman dalam; mode geser |
| Lensa | Sinematik & foto | Arang, Kabut, Sepia, Malam | Jurnal foto film: halaman hitam dan abu-abu berselang, Playfair Display tegak berpadu miring + Inter Tight, kolase cetakan foto di sekitar kutipan, nama berjalan di atas foto, daftar acara dua kolom berpanah, galeri arsip bernomor (tata letak `film`), penutup "Terima [foto] kasih" |
| Sinema | Sinematik & foto | Senja, Laut, Hitam Putih, Krem | Foto layar penuh berselubung gelap (slot foto dari Media atau video latar), mode slide + desktop terbelah sebagai bawaan, Cormorant + Allura |
| Bohemia | Boho & mandala | Terakota, Sage, Arang, Blush | Mandala tribal mengintip dari tepi dan menjadi lingkaran di balik foto, Josefin + Parisienne |
| Gelora | Retro & groovy | Senja, Mint, Disko Malam, Kopi Susu | Sinar matahari bertekstur, gelombang groovy, label kapsul, kartu berbayang, Fraunces + Dancing Script |
| Wastra | Etnik & tradisi | Sogan Merah, Nila, Hijau Tua, Kunyit | Pita batik bunga di kepala/kaki halaman dan kartu, pinggiran ganda seperti tepi kain |
| Sakinah | Islami | Pasir, Zaitun, Malam, Mawar | Masjid berkubah, lengkung mihrab di sampul dan foto, lentera, bintang delapan, pola bintang samar; Bismillah, QS. Ar-Rum 21, dan doa pengantin berbahasa Arab (Amiri) beserta artinya |
| Kencana | Klasik & damask | Hitam Emas, Biru Emas, Zamrud Emas, Gading Emas | Bingkai antik berkilau emas di sampul dan penutup, bingkai mawar untuk foto, sudut akantus, pembatas lili; Playfair + Allura |
| Inai | Etnik & tradisi | Inai, Terakota, Marun Emas, Zamrud | Sudut henna membingkai halaman dan foto, teratai di kaki halaman, buket henna di kartu acara |
| Taman Sari | Taman & floral | Lilac, Hijau Daun, Gading, Wengi | Taman Jawa: bunga menjuntai, pisang, janur, joglo, gunungan, kupu-kupu, melati, kalung sulur; 12 section lengkap dengan widget |
| Laras | Klasik & damask | Tosca, Marun, Biru Malam, Gading | Mahkota damask, renda di kaki halaman, pola damask samar, sulur dan pembatas barok, Cinzel + Parisienne |
| Sekar Jagad | Jawa | Sogan, Wulung, Ijo Pupus, Bang Bangan | Bingkai ganda, motif wajik, aksara Jawa, krama |
| Beton | Brutalism | Monokrom, Kuning Peringatan, Merah Bata, Biru Elektrik | Blok mentah, bayangan keras, huruf raksasa |
| Sunyi | Minimalis | Putih Gading, Sage, Abu Hangat, Biru Kabut | Ruang lapang, garis rambut, sketsa line-art, serif tipis |
| Huruf | Tipografi modern | Malam Neon, Terakota, Lavender, Hijau Mint | Nama raksasa, ampersand parallax, huruf bertahap |

- Template ditulis sebagai kode di `packages/templates` dan hanya memakai token tema, jadi variasi
  cukup mengganti tema. Test memastikan setiap kombinasi valid, hanya memakai placeholder dan font
  yang dikenal, elemen tidak keluar section, dan tanpa warna hex langsung.
- Galeri di tab **Template** (pratinjau memakai data undangan sendiri), pratinjau penuh di
  `/templates/{id}?wedding=…&variant=…`, favorit per user (`template_favorites`).
- **Pakai template** mempertahankan isi tambahan (default): variasi warna lain dari template yang
  sama hanya mengganti tema; template lain mengganti section bawaan (sampul, pembuka, mempelai,
  acara, penutup) tetapi section lain (galeri, RSVP, ucapan, amplop, cerita, section bebas, …)
  tetap dan widget di section bawaan (mis. musik di sampul) pindah ke section sejenis. Foto di
  bingkai khusus template tidak ikut (tetap di Media). Opsi "hanya isi template" mengganti total.
  Desain lama selalu disimpan sebagai versi otomatis. Desain mencatat `source` (template + variasi);
  desain lama dikenali dari id elemennya.
- **Ornamen bawaan** (`packages/design-schema/src/ornaments.ts`): ilustrasi vektor orisinal
  (ranting bunga, sudut bunga, sulur, kupu-kupu, ronce melati, janur, gunungan, joglo, semak,
  pohon, pisang, bingkai foto, karangan, cincin, kamboja, pendar, tempat foto) yang digambar dari
  kode dengan warna tema, sehingga ikut berubah saat variasi warna diganti. Elemen gambar memakai
  `src: "ornament:<id>"`; web menyajikannya di `/ornaments/<id>.svg?v=&c=` (cache permanen,
  naikkan `ORNAMENT_VERSION` bila gambar diubah). Ornamen samping punya versi `-kiri`/`-kanan`.
  Di editor ada tab **Ornamen** untuk menambah atau mengganti ornamen; tempat foto ("foto") diganti
  dengan memilih foto di tab Media.
- **Ornamen hasil trace** (`file: true`): artwork vektor (EPS) yang dijadikan SVG dengan slot warna
  (`{{flower}}`, `{{leaf}}`, …) di `apps/web/server/assets/ornaments/`, diisi warna tema oleh route
  ornamen. Set damask (mahkota, tunggal, renda, pola latar, garis miring) di-trace dari `822.eps`
  karya Galarodio (kredit tercatat di registry dan di komentar SVG). Set berikutnya (barok,
  inai, bingkai/pembatas/sudut emas, sketsa line-art, sulur) di-trace dari file Freepik dan
  Vecteezy di `assets/assets/` (tidak di-commit; kredit per ornamen di registry dan komentar SVG).
  Cara trace: Ghostscript merekam setiap `fill`/`stroke` lewat `pathforall` dan gradasi `shfill`
  (fungsi sampel/stitching dievaluasi), path majemuk dipecah per sub-path, lalu dikelompokkan
  berdasarkan kedekatan garis (grid) menjadi ornamen terpisah. Slot warna boleh bergeser terang:
  `{{flower+18}}` / `{{flower-12}}` (poin lightness HSL) sehingga bayangan dan kilau logam tetap
  ada di setiap tema; ornamen emas memakai gradasi lima titik dari satu slot.
- **Widget siaran langsung, video, dan dress code**: siaran langsung (link https YouTube, Instagram,
  Zoom, Google Meet, ...; platform dikenali otomatis, menampilkan tanggal dan jam acara pilihan),
  video YouTube/Vimeo (poster dulu; pemutar `youtube-nocookie.com` baru dimuat saat tamu menekan
  putar, `videoEmbed`), dan dress code (1–8 contoh warna, token tema atau hex).
- **Menu navigasi mengambang** (`presentation.menu`, aktif secara default): tombol di kiri atas kolom
  undangan membuka daftar section (nama section, atau jenisnya) dan melompat ke section itu; section
  yang sedang tampil disorot. Diatur di editor pada kotak "Tampilan undangan" section sampul.
- **Tambah ke Kalender** (widget hitung mundur, aktif secara default): tombol di bawah jam yang
  membuka Google Calendar berisi nama acara, jam (zona waktu undangan), tempat, dan link undangan;
  teks tombol bisa diubah atau tombol dimatikan di editor.
- **Konfirmasi via WhatsApp** (widget RSVP, opsional): bila nomor WhatsApp mempelai diisi, tamu dari
  link umum mengisi nama, kehadiran, jumlah orang, dan pesan, lalu terbuka WhatsApp dengan pesan
  yang sudah terisi. Tamu dengan link pribadi tetap tersimpan di sistem dan bisa juga mengirim
  pesannya lewat WhatsApp. Nomor `08…`/`+62…` dinormalkan ke `62…` (`whatsappNumber`).
- **Layar pembuka** (semua template): tamu pertama kali melihat sampul layar penuh dengan tombol
  **Buka Undangan**; ornamen melayang dan kupu-kupu mengepak. Saat dibuka, ornamen terbang ke luar
  (yang besar lebih jauh, seperti parallax), sampul zoom, lalu undangan masuk dengan zoom dari
  112% dan animasi masuknya baru dimulai (klik tombol juga membuka blokir autoplay musik). Diatur di
  editor pada section sampul (aktif/nonaktif, teks tombol); disimpan di `opening` dokumen desain,
  desain lama otomatis aktif. Pengunjung dengan *reduced motion* langsung masuk tanpa animasi.
- Template yang sudah punya widget sendiri (galeri, musik, …) menerima isi widget lama saat ganti
  template, jadi tidak ada widget ganda.
- Animasi di undangan memakai GSAP + ScrollTrigger: jenis baru `blur-in`, `wipe-up`, `letters`
  (huruf satu per satu) dan properti `parallax` (-1…1) per elemen, bisa diatur di editor.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/v1/templates?q=&category=&favorites=1` | Daftar + pratinjau section pertama |
| `GET /api/v1/templates/:id?variant=` | Dokumen lengkap satu variasi |
| `PUT/DELETE /api/v1/templates/:id/favorite` | Favorit |
| `POST /api/v1/weddings/:id/design/apply-template` | Pakai template `{ templateId, variantId }` |

## Foto & aset (Phase 7)

- Upload di editor, tab **Media** (pilih atau tarik file). Setiap foto diproses dengan `sharp`:
  orientasi kamera diterapkan, metadata (EXIF/GPS) dibuang, disimpan sebagai WebP maks. 2400 px
  + thumbnail 480 px. Isi file yang menentukan, bukan nama/ekstensinya. HEIC belum didukung.
- Batas: 15 MB per file, 200 foto dan 300 MB per undangan.
- Desain merujuk foto sebagai `asset:<id>`; API mengubahnya jadi URL (`assets` di data publik).
- Storage: `STORAGE_DRIVER=local` (dev, folder `apps/api/storage/`, disajikan di
  `http://localhost:3001/files/…`) atau `s3` (Cloudflare R2/S3, isi `S3_*` di `.env`).
- Foto yang masih dipakai desain tidak bisa dihapus kecuali dipaksa. Menghapus undangan ikut
  menghapus semua filenya.
- Pemrosesan masih langsung saat upload (±0,5 dtk/foto). Pindah ke queue BullMQ setelah ada
  Redis ≥ 6.2.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/v1/weddings/:id/assets` | Daftar foto + pemakaian kuota |
| `POST /api/v1/weddings/:id/assets` | Upload (multipart, field `file`) |
| `DELETE /api/v1/weddings/:id/assets/:assetId?force=1` | Hapus (409 bila masih dipakai) |

## Widget (Phase 8A)

Ditambahkan dari editor (**Tambah → + Widget…**) dan diatur di panel kanan. Di kanvas tampil
sebagai kotak penanda; di undangan dirender lengkap dengan data acara.

| Widget | Isi |
| --- | --- |
| Hitung mundur | Hari/jam/menit/detik ke acara pilihan (zona waktu undangan) |
| Galeri foto | Tata letak: grid 1–4 kolom, satu per satu (slide), deret geser, bento, mozaik, zig-zag, tumpuk 3D, arsip film bernomor; ganti otomatis untuk slide/tumpuk; lightbox (Esc/panah), foto dari Media |
| Peta lokasi | Peta Google dari tempat acara + tombol buka Maps (link Maps acara bila ada) |
| Musik latar | Audio dari Media, tombol bulat melayang; mulai saat tamu menyentuh layar |
| Amplop digital | Rekening/e-wallet + alamat, tombol salin |
| Cerita kami | Timeline tanggal, judul, isi |

Media kini juga menerima audio (MP3/M4A/OGG/WAV, maks. 12 MB), dikenali dari isi file.

## Ucapan tamu (Phase 8B)

- Widget **Ucapan & doa**: tamu menulis ucapan, merekam **pesan suara** atau **video bulat**
  (kamera depan, seperti video note WhatsApp) langsung di browser, tanpa login. Durasi maks.
  diatur pemilik (suara 5–120 dtk, default 60; video 5–60 dtk, default 30); perekam berhenti
  sendiri di batas itu.
- Server memeriksa: undangan dipublikasikan + desain punya widget Ucapan yang terlihat, jenis
  media diizinkan, format dikenali dari isi file (WebM/MP4/OGG/MP3), durasi dan ukuran
  (batas = durasi maks. × bitrate wajar), honeypot anti-bot, rate limit 5 kiriman/10 menit per IP,
  maks. 2000 ucapan per undangan.
- Pemilik memoderasi di tab **Ucapan** (sembunyikan/tampilkan, hapus beserta rekamannya).
- Mikrofon/kamera hanya bisa dibuka di HTTPS atau `localhost`. Uji dari HP lewat alamat IP
  jaringan lokal (http) tidak bisa merekam; gunakan tunnel HTTPS atau uji di laptop.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/v1/public/weddings/:slug/wishes?before=` | Ucapan yang tampil (20 per halaman) |
| `POST /api/v1/public/weddings/:slug/wishes` | Kirim (multipart: `guestName`, `message`, `mediaKind`, `durationMs`, `file`) |
| `GET /api/v1/weddings/:id/wishes` | Semua ucapan + jumlah (pemilik) |
| `PATCH/DELETE /api/v1/weddings/:id/wishes/:wishId` | Sembunyikan/tampilkan, hapus |

## Tamu & RSVP (Phase 9)

- Tab **Tamu**: tambah satu per satu atau impor (tempel dari Excel/Sheets: Nama, HP, Grup, Jatah),
  statistik (diundang/kursi, dibuka, hadir + jumlah orang, tidak hadir, ragu, belum jawab),
  cari/saring, ubah/hapus, ekspor CSV. Maks. 2000 tamu per undangan.
- Setiap tamu punya **link pribadi** `/{slug}?g=<token>` (10 karakter acak). Nama tamu tampil di
  undangan dan mengisi form ucapan. Tombol **Kirim WhatsApp** membuka wa.me dengan template pesan
  yang bisa diedit (`{nama}`, `{link}`).
- "Dibuka" dihitung oleh browser setelah halaman tampil (pratinjau link WhatsApp tidak terhitung).
- Widget **Konfirmasi kehadiran**: Hadir / Tidak hadir / (opsional) Masih ragu, jumlah orang
  sampai jatah tamu, catatan; bisa diubah. Tanpa link pribadi, tamu diminta memakai link-nya.
- `?to=Nama` tetap bisa dipakai, tetapi tidak membuka RSVP.

| Endpoint | Fungsi |
| --- | --- |
| `GET/POST /api/v1/weddings/:id/guests` | Daftar + statistik / tambah satu |
| `POST /api/v1/weddings/:id/guests/bulk` | Impor (maks. 500 per kali) |
| `PATCH/DELETE /api/v1/weddings/:id/guests/:guestId` | Ubah / hapus |
| `GET /api/v1/public/weddings/:slug/guests/:token` | Data tamu dari link pribadi |
| `POST /api/v1/public/weddings/:slug/guests/:token/open` | Catat dibuka |
| `PUT /api/v1/public/weddings/:slug/guests/:token/rsvp` | Kirim/ubah RSVP |

## Paket & pembayaran (Phase 10)

- Harga, isi paket, dan add-on: [docs/product/paket-harga.md](docs/product/paket-harga.md); daftar
  harganya di kode (`PLANS`, `ADDON_INFO` di `@wedding/types`), order menyalin harga saat dibuat.
- Tab **Paket**: pilih Basic/Premium/Eksklusif (upgrade = bayar selisih) dan add-on, bayar lewat
  popup **Midtrans Snap** (QRIS, VA, GoPay). Undangan baru bisa dipublikasikan setelah punya paket.
- Satu tagihan aktif per undangan (24 jam). Pilihan yang sama membuka tagihan yang sama; pilihan
  lain membatalkan yang lama di Midtrans dulu.
- Status lunas hanya dari Midtrans: webhook dengan tanda tangan SHA-512 yang valid, lalu status
  ditanyakan ulang ke Midtrans dan nominalnya dicocokkan. Halaman Paket juga menanyakan status
  sendiri, jadi di dev pembayaran Sandbox tetap tercatat walau webhook tidak sampai ke PC.
- Setiap webhook disimpan di `payment_notifications`.
- **Pembatas paket** (`PLAN_LIMITS`, `PlansService`): video, jumlah foto galeri, dan amplop
  digital dicek saat publikasi dan saat desain undangan yang sudah terbit diubah (402 + daftar
  alasan); ucapan suara/video mulai Premium; buku tamu digital hanya Eksklusif; kirim WhatsApp dan
  ekspor CSV dikunci di tampilan mulai Premium. Draf bebas memakai semua fitur.
- **Kunci nama/tanggal** (`checkIdentity`): setelah bayar, mengganti nama mempelai atau tanggal
  acara memakai 1 jatah koreksi (409 → konfirmasi → `PUT ...?useCorrection=true`; habis = 402).
  Salah ketik dan gelar tetap gratis. Rincian di [paket-harga.md](docs/product/paket-harga.md).
- **Masa aktif** (`invitationLifecycle`): lewat masa aktif, undangan publik menjawab 410 ("sudah
  berakhir"), atau tetap tampil sebagai arsip (RSVP/ucapan baru ditutup) dengan Simpan Selamanya.
  Dihitung saat dibuka, tanpa cron; perpanjangan langsung berlaku.
- **Link pratinjau** (`POST/DELETE /weddings/:id/preview-link`, publik `GET /public/previews/:token`,
  halaman `/pratinjau/<token>`): draf bisa dibagikan 7 hari dengan watermark, RSVP/ucapan mati.
- **Go-live**: halaman `/harga`, `/syarat-ketentuan`, `/kebijakan-privasi`, `/kebijakan-refund`,
  `/kontak` (identitas usaha dari `NUXT_PUBLIC_BUSINESS_*`); kuitansi email via SMTP (`SMTP_URL`);
  `/admin` untuk semua pesanan (`GET /api/v1/admin/orders`, akses `ADMIN_EMAILS`). Daftar yang
  masih harus diisi sebelum produksi: [docs/product/go-live.md](docs/product/go-live.md).
- `.env`: `MIDTRANS_SERVER_KEY`, `MIDTRANS_SIGNATURE_KEY`, `MIDTRANS_IS_PRODUCTION`,
  `NUXT_PUBLIC_MIDTRANS_CLIENT_KEY`. Sejak 28 Okt 2026 webhook ditandatangani dengan **Signature
  Secret Key** (Settings → Access Keys), yang berbeda dari Server Key begitu Server Key baru dibuat;
  kalau kosong, API memakai Server Key.
  Kunci Sandbox lama berawalan `SB-`, yang baru tidak; API menolak start bila kunci `SB-` dipakai
  dengan `MIDTRANS_IS_PRODUCTION=true`. Popup dimuat dari host yang sama dengan halaman bayar
  dari API, jadi Sandbox/Production cukup diatur dari `MIDTRANS_IS_PRODUCTION`.
- Webhook (Midtrans → Settings → Payment → Notification URL):
  `https://<domain-api>/api/v1/payments/midtrans/notification`. Di dev perlu tunnel (mis.
  `cloudflared tunnel --url http://localhost:3001`).

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/v1/weddings/:id/billing` | Paket aktif, masa aktif, riwayat pesanan |
| `POST /api/v1/weddings/:id/checkout` | Buat tagihan (`{ plan?, addons[] }`) → Snap token |
| `GET /api/v1/orders/:code` | Status pesanan (ditanyakan ulang ke Midtrans selama menunggu) |
| `POST /api/v1/payments/midtrans/notification` | Webhook Midtrans (publik, dicek tanda tangannya) |

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `pnpm dev` | Build paket bersama, lalu jalankan semua (watch) |
| `pnpm build` | Build semua paket & aplikasi |
| `pnpm check` | Lint + typecheck + test (jalankan sebelum commit) |
| `pnpm test` | Unit test (Vitest) |
| `pnpm format` | Rapikan kode dengan Prettier |
| `pnpm db:generate` | Buat file migrasi dari skema Drizzle |
| `pnpm db:migrate` | Jalankan migrasi ke database |
| `pnpm db:studio` | Buka Drizzle Studio |

## Konvensi

- Semua bentuk Design JSON lewat `@wedding/design-schema`; jangan membuat tipe desain sendiri
  di app.
- API memakai prefix `/api/v1`; tipe response ditaruh di `@wedding/types`.
- Line ending LF (lihat `.gitattributes`); format dengan Prettier.
