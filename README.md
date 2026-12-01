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

## Template (Phase 5)

| Template | Kategori | Variasi | Ciri |
| --- | --- | --- | --- |
| Taman Sari | Taman & floral | Lilac, Hijau Daun, Gading, Wengi | Taman Jawa: bunga menjuntai, pisang, janur, joglo, gunungan, kupu-kupu, melati; 12 section lengkap dengan widget |
| Sekar Jagad | Jawa | Sogan, Wulung, Ijo Pupus | Bingkai ganda, motif wajik, aksara Jawa, krama |
| Beton | Brutalism | Monokrom, Kuning Peringatan, Merah Bata | Blok mentah, bayangan keras, huruf raksasa |
| Sunyi | Minimalis | Putih Gading, Sage, Abu Hangat | Ruang lapang, garis rambut, serif tipis |
| Huruf | Tipografi modern | Malam Neon, Terakota, Lavender | Nama raksasa, ampersand parallax, huruf bertahap |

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
| Galeri foto | Grid 1–4 kolom atau geser, lightbox (Esc/panah), foto dari Media |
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
