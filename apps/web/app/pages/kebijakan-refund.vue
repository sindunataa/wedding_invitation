<script setup lang="ts">
const business = useBusiness();
</script>

<template>
  <SiteInfoPage title="Kebijakan Refund" updated="5 Desember 2026">
    <p>
      Paket dan add-on {{ business.name }} adalah produk digital yang langsung aktif setelah dibayar. Karena itu refund
      hanya diberikan dalam keadaan berikut.
    </p>

    <h2>Refund penuh</h2>
    <ul>
      <li>Kamu terbayar dua kali untuk pesanan yang sama, atau dana terpotong tetapi paket tidak aktif.</li>
      <li>Undangan belum pernah dipublikasikan dan permintaan diajukan paling lambat 7 hari setelah pembayaran.</li>
      <li>
        Undangan tidak bisa dibuka tamu lebih dari 24 jam berturut-turut selama masa aktif karena gangguan dari pihak kami
        yang tidak bisa kami pulihkan.
      </li>
    </ul>

    <h2>Tidak bisa di-refund</h2>
    <ul>
      <li>Undangan yang sudah dipublikasikan, kecuali karena gangguan di atas.</li>
      <li>Add-on yang sudah dipakai (misalnya jatah koreksi nama/tanggal yang sudah terpakai).</li>
      <li>Pesanan yang melanggar <NuxtLink to="/syarat-ketentuan">Syarat &amp; Ketentuan</NuxtLink>.</li>
    </ul>

    <h2>Cara mengajukan</h2>
    <ol class="list-decimal space-y-1 pl-5">
      <li>Hubungi kami lewat halaman <NuxtLink to="/kontak">Kontak</NuxtLink> dengan kode pesanan (UND-…) dan alasannya.</li>
      <li>Kami menjawab dalam 2 hari kerja.</li>
      <li>
        Refund yang disetujui dikembalikan lewat Midtrans ke metode pembayaran asal, atau ke rekening atas nama pembeli
        bila metode itu tidak mendukung refund, paling lambat 14 hari kerja.
      </li>
    </ol>
    <p>Setelah refund, paket atau add-on yang bersangkutan dinonaktifkan.</p>
  </SiteInfoPage>
</template>
