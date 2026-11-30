# 0002 — Design JSON per section

- Status: diterima (2026-11-30)

## Konteks

Editor bergaya Canva memakai posisi bebas (x/y), sedangkan undangan dibuka sebagai website
yang di-scroll di HP dan desktop. Satu canvas poster 1080×1920 sulit dijadikan halaman panjang
yang nyaman.

## Keputusan

Dokumen terdiri dari **section** yang bertumpuk vertikal. Setiap section punya tinggi sendiri dan
berisi elemen dengan posisi bebas relatif terhadap section. Lebar semua section sama
(`canvas.width`, default 1080) dan di-scale ke lebar layar.

## Konsekuensi

- Editor tetap terasa seperti Canva di dalam satu section.
- Section bisa ditambah, dihapus, diurutkan, dan dipakai ulang antar-template.
- Section berbasis data (galeri, RSVP, ucapan, hitung mundur) nanti mendapat elemen widget
  khusus; perubahan skema dilakukan dengan menaikkan `version` + migrasi.
