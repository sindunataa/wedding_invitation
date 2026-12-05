<script setup lang="ts">
import type { WeddingDetailDto, WeddingResponse } from '@wedding/types';

definePageMeta({ layout: 'dashboard', middleware: 'auth' });

const route = useRoute();
const api = useApi();
const id = computed(() => String(route.params.id));

const { data: wedding, error } = await useAsyncData(
  () => `wedding:${id.value}`,
  () => api<WeddingResponse>(`/weddings/${id.value}`).then((r) => r.wedding),
);
if (error.value || !wedding.value) {
  throw createError({ statusCode: 404, statusMessage: 'Undangan tidak ditemukan', fatal: true });
}
provideWedding(wedding as Ref<WeddingDetailDto>);

useHead({ title: () => wedding.value?.title ?? 'Undangan' });

const tabs = computed(() => {
  const base = `/dashboard/weddings/${id.value}`;
  return [
    { to: base, label: 'Ringkasan' },
    { to: `${base}/couple`, label: 'Mempelai' },
    { to: `${base}/events`, label: 'Acara' },
    { to: `${base}/templates`, label: 'Template' },
    { to: `${base}/design`, label: 'Desain' },
    { to: `${base}/guests`, label: 'Tamu' },
    { to: `${base}/wishes`, label: 'Ucapan' },
    { to: `${base}/attendance`, label: 'Kehadiran' },
    { to: `${base}/paket`, label: 'Paket' },
    { to: `${base}/settings`, label: 'Pengaturan' },
  ];
});
</script>

<template>
  <div v-if="wedding" class="space-y-6">
    <div class="space-y-3">
      <NuxtLink to="/dashboard" class="text-sm text-brand-500 hover:text-brand-900">← Undangan saya</NuxtLink>
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="font-serif text-3xl text-brand-900">{{ wedding.title }}</h1>
        <WeddingStatusBadge :status="wedding.status" />
      </div>
    </div>

    <nav class="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Bagian undangan">
      <ul class="flex min-w-max gap-1 border-b border-brand-100">
        <li v-for="tab in tabs" :key="tab.to">
          <NuxtLink
            :to="tab.to"
            class="-mb-px block border-b-2 border-transparent px-3 py-2 text-sm text-brand-700 hover:text-brand-900"
            exact-active-class="border-brand-700! font-semibold text-brand-900"
          >
            {{ tab.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <NuxtPage />
  </div>
</template>
