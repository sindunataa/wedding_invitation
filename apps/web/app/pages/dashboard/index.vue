<script setup lang="ts">
import { formatEventDate, type WeddingListResponse } from '@wedding/types';

definePageMeta({ layout: 'dashboard', middleware: 'auth' });
useHead({ title: 'Undangan saya' });

const { user } = useAuth();
const api = useApi();
const config = useRuntimeConfig();
const host = config.public.siteUrl.replace(/^https?:\/\//, '');

const { data: weddings, error, refresh, status } = await useAsyncData('weddings', () =>
  api<WeddingListResponse>('/weddings').then((r) => r.weddings),
);
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="space-y-1">
        <h1 class="font-serif text-3xl text-brand-900">Halo, {{ user?.name }}</h1>
        <p class="text-brand-700">Semua undangan yang kamu buat ada di sini.</p>
      </div>
      <NuxtLink
        v-if="weddings?.length"
        to="/dashboard/weddings/new"
        class="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
      >
        + Buat undangan
      </NuxtLink>
    </div>

    <UiAlert v-if="error" tone="error">
      Daftar undangan gagal dimuat. {{ apiErrorMessage(error) }}
      <button type="button" class="ml-1 font-semibold underline" @click="refresh()">Coba lagi</button>
    </UiAlert>

    <ul v-else-if="weddings?.length" class="grid gap-4 sm:grid-cols-2">
      <li v-for="wedding in weddings" :key="wedding.id">
        <NuxtLink
          :to="`/dashboard/weddings/${wedding.id}`"
          class="flex h-full flex-col gap-3 rounded-2xl border border-brand-100 bg-white p-5 transition hover:border-brand-300 hover:shadow-sm"
        >
          <div class="flex items-start justify-between gap-3">
            <h2 class="font-serif text-xl text-brand-900">{{ wedding.title }}</h2>
            <WeddingStatusBadge :status="wedding.status" />
          </div>
          <p class="truncate text-sm text-brand-500">{{ host }}/{{ wedding.slug }}</p>
          <p class="mt-auto text-sm text-brand-700">
            {{ wedding.firstEventDate ? formatEventDate(wedding.firstEventDate) : 'Tanggal acara belum diisi' }}
          </p>
        </NuxtLink>
      </li>
    </ul>

    <section
      v-else-if="status !== 'pending'"
      class="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-brand-300 bg-white px-6 py-14 text-center"
    >
      <h2 class="text-lg font-semibold text-brand-900">Belum ada undangan</h2>
      <p class="max-w-sm text-sm text-brand-700">
        Buat undangan pertamamu: isi nama panggilan kalian dan pilih alamat undangannya.
      </p>
      <NuxtLink
        to="/dashboard/weddings/new"
        class="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
      >
        Buat undangan
      </NuxtLink>
    </section>
  </div>
</template>
