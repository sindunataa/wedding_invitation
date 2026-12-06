<script setup lang="ts">
/** Shown above the couple and events forms once the wedding is paid (Kunci nama/tanggal). */
const wedding = useWedding();
const identity = computed(() => wedding.value.identity);
</script>

<template>
  <UiAlert v-if="identity.locked">
    Nama mempelai dan tanggal acara terkunci sejak undangan dibayar. Perbaikan salah ketik dan gelar
    tetap gratis; mengganti nama atau tanggal memakai 1 jatah koreksi
    (sisa <strong>{{ identity.correctionsLeft }}</strong>).
    <NuxtLink
      v-if="identity.correctionsLeft === 0"
      :to="`/dashboard/weddings/${wedding.id}/paket`"
      class="font-semibold underline"
    >Beli koreksi</NuxtLink>
  </UiAlert>
</template>
