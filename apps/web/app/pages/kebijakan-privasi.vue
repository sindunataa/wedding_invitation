<script setup lang="ts">
const business = useBusiness();
</script>

<template>
  <SiteInfoPage title="Kebijakan Privasi" updated="5 Desember 2026">
    <p>Kebijakan ini menjelaskan data apa yang dikumpulkan {{ business.name }}, untuk apa, dan hak kamu atasnya.</p>

    <h2>Data yang kami simpan</h2>
    <ul>
      <li><strong>Akun:</strong> nama, email, kata sandi (disimpan dalam bentuk hash, tidak bisa dibaca).</li>
      <li><strong>Isi undangan:</strong> nama mempelai dan orang tua, acara, lokasi, desain, foto, video, dan lagu yang kamu unggah.</li>
      <li>
        <strong>Data tamu:</strong> daftar tamu yang kamu masukkan, konfirmasi kehadiran, ucapan, rekaman suara/video
        ucapan, dan catatan check-in.
      </li>
      <li>
        <strong>Pembayaran:</strong> kode pesanan, nominal, metode, dan status dari Midtrans. Data kartu atau rekening
        tidak pernah kami terima atau simpan.
      </li>
      <li><strong>Teknis:</strong> cookie sesi untuk login dan catatan server (alamat IP, waktu) untuk keamanan.</li>
    </ul>

    <h2>Untuk apa</h2>
    <ul>
      <li>Menjalankan undangan dan fitur yang kamu pakai, termasuk menampilkannya ke tamu yang punya tautan.</li>
      <li>Memproses pembayaran dan mengirim kuitansi atau email penting terkait akun.</li>
      <li>Menjaga keamanan dan mencegah penyalahgunaan.</li>
    </ul>
    <p>Kami tidak menjual data dan tidak memakainya untuk iklan.</p>

    <h2>Dengan siapa dibagikan</h2>
    <ul>
      <li>Midtrans, untuk memproses pembayaran.</li>
      <li>Penyedia server dan penyimpanan file yang menjalankan layanan untuk kami.</li>
      <li>Pihak berwenang bila diwajibkan hukum.</li>
    </ul>

    <h2>Berapa lama</h2>
    <p>
      Data undangan disimpan selama akun aktif. Menghapus undangan ikut menghapus data tamu dan file-filenya. Catatan
      pembayaran disimpan sesuai kewajiban pembukuan.
    </p>

    <h2>Hak kamu</h2>
    <p>
      Kamu bisa melihat, mengubah, dan menghapus data undangan dari dashboard, atau meminta penghapusan akun lewat halaman
      <NuxtLink to="/kontak">Kontak</NuxtLink>. Tamu yang ingin ucapannya dihapus bisa menghubungi mempelai atau kami.
    </p>
  </SiteInfoPage>
</template>
