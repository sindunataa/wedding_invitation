<script setup lang="ts">
import { daysUntil, formatEventDate, todayIn } from '@wedding/types';

/**
 * Where the invitation is in its active period: a reminder in the last 30 days, and what guests
 * see once it is over (archive or "sudah berakhir"). Nothing while there is time left.
 */
const props = withDefaults(defineProps<{ linkToPaket?: boolean }>(), { linkToPaket: true });
const wedding = useWedding();
const lifecycle = computed(() => wedding.value.lifecycle);
const daysLeft = computed(() =>
  lifecycle.value.activeUntil ? daysUntil(lifecycle.value.activeUntil, todayIn(wedding.value.timezone)) : null,
);
const until = computed(() => (lifecycle.value.activeUntil ? formatEventDate(lifecycle.value.activeUntil) : ''));
const show = computed(
  () => lifecycle.value.phase !== 'active' || (wedding.value.status === 'published' && daysLeft.value !== null && daysLeft.value <= 30),
);
const paket = computed(() => `/dashboard/weddings/${wedding.value.id}/paket`);
</script>

<template>
  <UiAlert v-if="show" :tone="lifecycle.phase === 'ended' ? 'error' : 'info'">
    <template v-if="lifecycle.phase === 'ended'">
      Masa aktif undangan berakhir {{ until }}. Tamu yang membuka tautan sekarang melihat halaman
      "Undangan sudah berakhir". Beli Perpanjang 1 tahun untuk membukanya lagi, atau Simpan Selamanya untuk
      menyimpannya sebagai arsip kenangan.
    </template>
    <template v-else-if="lifecycle.phase === 'archived'">
      Masa aktif selesai {{ until }}. Undangan tetap bisa dibuka sebagai arsip kenangan; RSVP dan ucapan baru
      sudah ditutup. Perpanjang 1 tahun untuk membukanya lagi.
    </template>
    <template v-else>
      Undangan aktif sampai {{ until }}
      ({{ daysLeft === 0 ? 'hari terakhir' : `${daysLeft} hari lagi` }}).
      <template v-if="lifecycle.afterwards === 'archived'">
        Setelah itu undangan menjadi arsip kenangan (Simpan Selamanya): tetap bisa dibuka, RSVP dan ucapan baru ditutup.
      </template>
      <template v-else>
        Setelah itu tamu melihat halaman "Undangan sudah berakhir", kecuali undangan diperpanjang atau disimpan selamanya.
      </template>
    </template>
    <NuxtLink v-if="props.linkToPaket" :to="paket" class="ml-1 font-semibold underline">Lihat paket</NuxtLink>
  </UiAlert>
</template>
