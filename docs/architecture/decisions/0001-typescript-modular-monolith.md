# 0001 — TypeScript end-to-end, modular monolith

- Status: diterima (2026-11-30)

## Konteks

Satu developer, 15–20 jam/minggu. Editor canvas wajib berjalan di browser (JavaScript). Inti
produk adalah Design JSON yang dibaca dan ditulis oleh editor, API, dan renderer.

## Keputusan

- TypeScript untuk web, editor, API, dan paket bersama.
- Satu backend NestJS sebagai modular monolith (satu modul per domain: auth, wedding, design,
  template, guest, billing, ...).
- Python (FastAPI) baru untuk fitur AI, Go baru untuk realtime/high load, keduanya setelah MVP.

## Konsekuensi

- Skema Design JSON ditulis sekali (`packages/design-schema`) dan dipakai di semua tempat.
- Satu bahasa, satu toolchain, satu repo.
- Modul NestJS dijaga tetap terpisah agar bisa dipecah jadi service bila benar-benar perlu.
