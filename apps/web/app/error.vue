<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();
const notFound = computed(() => props.error.statusCode === 404);

useHead({ title: notFound.value ? 'Tidak ditemukan' : 'Terjadi kesalahan' });
</script>

<template>
  <main class="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
    <p class="font-serif text-6xl text-brand-300">{{ error.statusCode }}</p>
    <h1 class="font-serif text-2xl text-brand-900">
      {{ notFound ? 'Halaman tidak ditemukan' : 'Terjadi kesalahan' }}
    </h1>
    <p class="max-w-sm text-brand-700">
      {{
        notFound
          ? 'Undangan atau halaman yang kamu cari tidak ada, belum dipublikasikan, atau alamatnya sudah berubah.'
          : 'Coba muat ulang halaman ini beberapa saat lagi.'
      }}
    </p>
    <button
      type="button"
      class="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
      @click="clearError({ redirect: '/' })"
    >
      Kembali ke beranda
    </button>
  </main>
</template>
