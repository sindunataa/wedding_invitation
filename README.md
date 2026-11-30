# Undangan Studio (nama sementara)

Platform SaaS undangan pernikahan digital: editor desain bergaya Canva, template, halaman undangan
publik, manajemen tamu & RSVP.

Status: **Phase 0 — fondasi** (monorepo, API health check, skema Design JSON v1).
Arsitektur dan keputusan: [`docs/architecture/overview.md`](docs/architecture/overview.md).

## Isi repo

```text
apps/
  web/              Nuxt 4 + Tailwind v4        http://localhost:3000
  api/              NestJS 11 + Drizzle ORM     http://localhost:3001/api/v1
packages/
  design-schema/    Design JSON: tipe + validasi Zod + helper (dipakai web & api)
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

:: 4. Jalankan web + api
pnpm dev
```

Buka http://localhost:3000. Status API dan PostgreSQL harus hijau.
Cek API langsung: http://localhost:3001/api/v1/health (200 = sehat, 503 = ada yang mati).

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
