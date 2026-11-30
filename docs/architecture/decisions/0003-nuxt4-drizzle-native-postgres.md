# 0003 — Nuxt 4, Drizzle, PostgreSQL native untuk dev

- Status: diterima (2026-11-30)

## Keputusan

- **Nuxt 4** (bukan Nuxt 3 seperti di blueprint): Nuxt 3 sudah lewat masa maintenance; konsepnya
  sama.
- **Drizzle ORM**: skema tabel ditulis di TypeScript, ringan, nyaman untuk kolom JSONB.
- **Tailwind v4** lewat plugin Vite.
- **Dev lokal memakai PostgreSQL 18 native** di PC (port 5433). Docker tidak wajib; compose
  tersedia di `infrastructure/docker` untuk mesin lain/CI.
- **Redis** baru dipakai di Phase 7 (queue); BullMQ butuh Redis ≥ 6.2.
- **CI** ditunda sampai repo dipush ke GitHub; sementara pakai `pnpm check`.
- Paket bersama dibangun dengan **tsup** (ESM + CJS) karena Nuxt memakai ESM dan NestJS CJS.
