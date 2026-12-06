<script setup lang="ts">
import { PREVIEW_LINK_DAYS } from '@wedding/types';

const business = useBusiness();
</script>

<template>
  <SiteInfoPage title="Syarat & Ketentuan" updated="5 Desember 2026">
    <p>
      Syarat ini berlaku untuk penggunaan layanan undangan pernikahan digital {{ business.name }} ("kami"). Dengan
      membuat akun atau membayar paket, kamu menyetujuinya.
    </p>

    <h2>1. Layanan</h2>
    <p>
      Kami menyediakan editor dan template untuk membuat undangan pernikahan digital, halaman undangan publik, daftar
      tamu, konfirmasi kehadiran, ucapan, dan fitur lain sesuai paket. Desain dan pratinjau gratis; undangan baru bisa
      dipublikasikan setelah paket dibayar. Link pratinjau berlaku {{ PREVIEW_LINK_DAYS }} hari dan diberi tanda
      pratinjau.
    </p>

    <h2>2. Akun</h2>
    <ul>
      <li>Kamu bertanggung jawab menjaga kerahasiaan kata sandi dan semua aktivitas di akunmu.</li>
      <li>Data yang kamu isi harus benar. Kami boleh menonaktifkan akun yang dipakai untuk penipuan atau penyalahgunaan.</li>
    </ul>

    <h2>3. Paket, pembayaran, dan masa aktif</h2>
    <ul>
      <li>Harga tercantum di halaman <NuxtLink to="/harga">Harga</NuxtLink>, dalam Rupiah, dibayar sekali per undangan.</li>
      <li>Pembayaran diproses oleh Midtrans. Paket aktif otomatis setelah pembayaran diterima.</li>
      <li>
        Undangan aktif sampai jangka waktu paket setelah tanggal acara terakhir. Setelah itu undangan tidak bisa dibuka
        tamu, kecuali diperpanjang atau memakai add-on Simpan Selamanya (menjadi arsip: tetap bisa dibuka, konfirmasi
        kehadiran dan ucapan baru ditutup).
      </li>
      <li>
        Satu paket berlaku untuk satu pasangan dan satu pernikahan. Setelah bayar, nama mempelai dan tanggal acara
        terkunci; perbaikan salah ketik gratis, perubahan lain memakai jatah koreksi (1 gratis, berikutnya add-on
        berbayar).
      </li>
      <li>Refund mengikuti <NuxtLink to="/kebijakan-refund">Kebijakan Refund</NuxtLink>.</li>
    </ul>

    <h2>4. Konten milikmu</h2>
    <ul>
      <li>
        Foto, video, lagu, dan teks yang kamu unggah tetap milikmu. Kamu memberi kami izin untuk menyimpan dan
        menampilkannya di undanganmu selama layanan berjalan.
      </li>
      <li>
        Kamu menjamin berhak memakai konten itu (termasuk hak cipta lagu dan foto) dan tidak melanggar hukum, kesusilaan,
        atau hak orang lain. Kami boleh menurunkan konten yang dilaporkan melanggar.
      </li>
      <li>Ucapan dan rekaman tamu bisa kamu sembunyikan dari dashboard.</li>
    </ul>

    <h2>5. Larangan</h2>
    <p>
      Layanan tidak boleh dipakai untuk spam, penipuan, menyebarkan malware, mengumpulkan data orang lain tanpa izin, atau
      mengganggu sistem kami.
    </p>

    <h2>6. Ketersediaan dan tanggung jawab</h2>
    <p>
      Kami berusaha menjaga layanan tetap berjalan, tetapi tidak menjamin bebas gangguan. Sejauh diizinkan hukum,
      tanggung jawab kami atas kerugian yang timbul dari layanan terbatas pada jumlah yang kamu bayar untuk undangan yang
      bersangkutan.
    </p>

    <h2>7. Perubahan</h2>
    <p>
      Kami bisa mengubah syarat ini. Perubahan penting diumumkan di situs atau lewat email; harga paket yang sudah dibayar
      tidak berubah.
    </p>

    <h2>8. Hukum dan kontak</h2>
    <p>
      Syarat ini tunduk pada hukum Republik Indonesia. Pertanyaan: lihat halaman <NuxtLink to="/kontak">Kontak</NuxtLink>.
    </p>
  </SiteInfoPage>
</template>
