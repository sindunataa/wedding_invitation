# Arsitektur — ringkasan

Dokumen ini merangkum blueprint awal dan keputusan yang sudah diambil. Blueprint lengkap
(`wedding-invitation-saas-blueprint.md`) bisa ditaruh di folder `docs/` sebagai referensi.

## Inti produk

```text
Design JSON  →  Editor (canvas)  →  Template  →  Renderer publik (SSR)
```

Semua bagian membaca dan menulis **Design JSON** yang skemanya ada di
`packages/design-schema`. Editor, API, renderer, dan (nanti) AI memakai skema yang sama, jadi
tidak ada dua definisi yang bisa berbeda.

## Struktur

| Bagian | Isi |
| --- | --- |
| `apps/web` | Nuxt 4: dashboard, editor (`/editor/[id]`), undangan publik (`/[slug]`) |
| `apps/api` | NestJS 11 modular monolith, prefix `/api/v1`, Drizzle ORM ke PostgreSQL |
| `packages/design-schema` | Tipe + validasi Zod untuk Design JSON, helper placeholder & tema |
| `packages/types` | Tipe request/response API |
| `infrastructure/docker` | docker-compose opsional (Postgres + Redis) |

## Model Design JSON v1 (per section)

```text
DesignDocument
├── version: 1
├── canvas.width: 1080          lebar desain; di-scale ke layar
├── theme: colors + fonts       token yang dirujuk elemen ("$primary", "$heading")
└── sections[]                  bertumpuk vertikal, tinggi masing-masing bebas
    ├── kind: cover | couple | event | gallery | rsvp | ...
    ├── background: color / image / overlay
    └── elements[]              urutan = urutan layer
        ├── text   content (boleh "{{couple.groom.nickname}}") + style
        ├── image  src "asset:<id>" atau https URL, fit, crop
        └── shape  rect | ellipse | line, fill, stroke
```

- **Responsif:** di HP section tampil selebar layar; di desktop jadi kolom ±480px di tengah.
  Posisi elemen di-scale, bukan di-reflow, jadi desain tetap seperti di editor.
- **Tema:** warna/font ditulis sebagai token. Ganti tema (Gold → Sage) = ganti nilai token,
  tanpa menyentuh elemen.
- **Placeholder:** template berlaku untuk pasangan mana pun; data diambil dari wedding saat render.
- **Id unik** di seluruh dokumen (section + elemen) supaya editor bisa menunjuk node mana pun.

## Keputusan

Lihat `decisions/`:

- [0001 — TypeScript end-to-end, modular monolith](decisions/0001-typescript-modular-monolith.md)
- [0002 — Design JSON per section](decisions/0002-section-based-design-json.md)
- [0003 — Nuxt 4, Drizzle, Postgres native untuk dev](decisions/0003-nuxt4-drizzle-native-postgres.md)

## Catatan untuk fase berikutnya

- **Tamu:** pakai token per tamu (`?g=abc123`), bukan `?to=Nama`, supaya RSVP tidak bisa
  dipalsukan.
- **Cache:** halaman undangan di-cache per slug; bagian personal (nama tamu, tracking "dibuka")
  diisi di sisi client agar tidak ikut ter-cache.
- **Slug:** siapkan daftar kata terlarang (`login`, `api`, `dashboard`, `pricing`, ...).
- **Versi desain:** snapshot berkala/manual, bukan setiap autosave.
- **Paket & pembayaran:** lihat [../product/paket-harga.md](../product/paket-harga.md)
  (Midtrans Snap, bayar per undangan).
- **Belum ada di roadmap:** custom domain + SSL.
