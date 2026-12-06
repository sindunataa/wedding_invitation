<script setup lang="ts">
import { ADDON_INFO, ADDONS, formatRupiah, PLANS, WEDDING_PLANS } from '@wedding/types';

/** Public price list: the same catalogue the checkout uses (PLANS, ADDON_INFO). */
</script>

<template>
  <SiteInfoPage title="Harga">
    <p>
      Desain dan pratinjau undangan gratis. Bayar sekali per undangan saat akan dipublikasikan, tanpa langganan.
      Harga sudah termasuk biaya pembayaran.
    </p>
    <div class="grid gap-4 sm:grid-cols-3">
      <section
        v-for="id in WEDDING_PLANS"
        :key="id"
        class="space-y-3 rounded-2xl border bg-white p-5"
        :class="id === 'premium' ? 'border-brand-500' : 'border-brand-100'"
      >
        <h2 class="!mt-0 text-lg font-semibold text-brand-900">{{ PLANS[id].name }}</h2>
        <p class="text-2xl font-semibold text-brand-900">{{ formatRupiah(PLANS[id].price) }}</p>
        <ul class="space-y-1 text-sm">
          <li v-for="f in PLANS[id].features" :key="f">{{ f }}</li>
        </ul>
      </section>
    </div>
    <p class="text-sm">
      Naik paket kapan saja dengan membayar selisihnya. Masa aktif dihitung dari tanggal acara terakhir.
    </p>

    <h2>Tambahan</h2>
    <ul>
      <li v-for="id in ADDONS" :key="id">
        <span class="font-semibold text-brand-900">{{ ADDON_INFO[id].name }}</span> —
        {{ formatRupiah(ADDON_INFO[id].price) }}. {{ ADDON_INFO[id].description }}
      </li>
    </ul>

    <h2>Pembayaran</h2>
    <p>
      QRIS, transfer bank (virtual account), dan GoPay, diproses oleh Midtrans. Paket aktif otomatis begitu pembayaran
      diterima. Lihat juga <NuxtLink to="/syarat-ketentuan">Syarat &amp; Ketentuan</NuxtLink> dan
      <NuxtLink to="/kebijakan-refund">Kebijakan Refund</NuxtLink>.
    </p>
    <NuxtLink
      to="/register"
      class="!no-underline inline-flex rounded-lg bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900"
    >
      Mulai gratis
    </NuxtLink>
  </SiteInfoPage>
</template>
