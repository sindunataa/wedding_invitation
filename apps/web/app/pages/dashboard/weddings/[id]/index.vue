<script setup lang="ts">
import { formatEventDate, formatEventTime, getPublishIssues, type WeddingResponse } from '@wedding/types';

const wedding = useWedding();
const api = useApi();
const config = useRuntimeConfig();

const publicUrl = computed(() => `${config.public.siteUrl}/${wedding.value.slug}`);
const issues = computed(() => getPublishIssues(wedding.value));
const base = computed(() => `/dashboard/weddings/${wedding.value.id}`);

const pending = ref(false);
const message = ref<{ tone: 'success' | 'error'; text: string; details?: string[] } | null>(null);
const copied = ref(false);

async function setPublished(publish: boolean) {
  message.value = null;
  pending.value = true;
  try {
    const res = await api<WeddingResponse>(`/weddings/${wedding.value.id}/${publish ? 'publish' : 'unpublish'}`, {
      method: 'POST',
    });
    wedding.value = res.wedding;
    message.value = {
      tone: 'success',
      text: publish ? 'Undangan dipublikasikan. Bagikan tautannya ke tamu.' : 'Publikasi dibatalkan. Undangan tidak bisa dibuka tamu.',
    };
  } catch (err) {
    message.value = {
      tone: 'error',
      text: apiErrorMessage(err),
      details: apiErrorList(err),
    };
  } finally {
    pending.value = false;
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(publicUrl.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    copied.value = false;
  }
}

const comingSoon = ['Galeri foto', 'Cerita', 'Musik', 'Amplop digital', 'Tamu & RSVP', 'Domain sendiri'];
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-[1fr_20rem]">
    <div class="space-y-6">
      <section class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6">
        <h2 class="text-lg font-semibold text-brand-900">Publikasi</h2>
        <WeddingLifecycleNote />
        <UiAlert v-if="message" :tone="message.tone">
          {{ message.text }}
          <ul v-if="message.details?.length" class="mt-2 list-disc pl-5">
            <li v-for="d in message.details" :key="d">{{ d }}</li>
          </ul>
        </UiAlert>

        <template v-if="wedding.status === 'published'">
          <p class="text-sm text-brand-700">Undangan bisa dibuka siapa saja yang punya tautan ini:</p>
          <div class="flex flex-wrap items-center gap-2">
            <a
              :href="publicUrl"
              target="_blank"
              rel="noopener"
              class="min-w-0 flex-1 truncate rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-900 underline"
            >
              {{ publicUrl }}
            </a>
            <UiButton variant="secondary" @click="copyLink">{{ copied ? 'Tersalin' : 'Salin' }}</UiButton>
          </div>
          <UiButton variant="ghost" :loading="pending" @click="setPublished(false)">Batalkan publikasi</UiButton>
        </template>

        <template v-else-if="issues.length">
          <p class="text-sm text-brand-700">Lengkapi dulu sebelum dipublikasikan:</p>
          <ul class="space-y-2 text-sm">
            <li v-for="issue in issues" :key="issue" class="flex items-start gap-2 text-brand-900">
              <span class="mt-1.5 size-2 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
              {{ issue }}
            </li>
          </ul>
          <div class="flex flex-wrap gap-2">
            <NuxtLink :to="`${base}/couple`" class="text-sm font-semibold text-brand-900 underline">Isi mempelai</NuxtLink>
            <NuxtLink :to="`${base}/events`" class="text-sm font-semibold text-brand-900 underline">Isi acara</NuxtLink>
          </div>
        </template>

        <template v-else-if="!wedding.plan">
          <p class="text-sm text-brand-700">
            Semua data wajib sudah lengkap. Pilih paket untuk mempublikasikan undangan di
            <span class="font-semibold text-brand-900">{{ publicUrl }}</span>.
          </p>
          <NuxtLink
            :to="`${base}/paket`"
            class="inline-flex rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Pilih paket
          </NuxtLink>
        </template>

        <template v-else>
          <p class="text-sm text-brand-700">
            Semua data wajib sudah lengkap. Setelah dipublikasikan, undangan bisa dibuka di
            <span class="font-semibold text-brand-900">{{ publicUrl }}</span>.
          </p>
          <UiButton :loading="pending" @click="setPublished(true)">Publikasikan</UiButton>
        </template>
      </section>

      <WeddingPreviewLink v-if="wedding.status !== 'published'" />

      <section class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-brand-900">Acara</h2>
          <NuxtLink :to="`${base}/events`" class="text-sm text-brand-500 hover:text-brand-900">Ubah</NuxtLink>
        </div>
        <p v-if="!wedding.events.length" class="text-sm text-brand-500">Belum ada acara.</p>
        <ul v-else class="divide-y divide-brand-100">
          <li v-for="event in wedding.events" :key="event.id" class="py-3 first:pt-0 last:pb-0">
            <p class="font-semibold text-brand-900">{{ event.name }}</p>
            <p class="text-sm text-brand-700">
              {{ formatEventDate(event.date) }} · {{ formatEventTime(event.startTime, event.endTime, wedding.timezone) }}
            </p>
            <p class="text-sm text-brand-500">{{ event.venueName }}</p>
          </li>
        </ul>
      </section>
    </div>

    <aside class="space-y-6">
      <section class="space-y-3 rounded-2xl border border-brand-100 bg-white p-6">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-brand-900">Mempelai</h2>
          <NuxtLink :to="`${base}/couple`" class="text-sm text-brand-500 hover:text-brand-900">Ubah</NuxtLink>
        </div>
        <dl class="space-y-2 text-sm">
          <div>
            <dt class="text-brand-500">Pria</dt>
            <dd class="text-brand-900">{{ wedding.couple.groom.fullName || wedding.couple.groom.nickname }}</dd>
          </div>
          <div>
            <dt class="text-brand-500">Wanita</dt>
            <dd class="text-brand-900">{{ wedding.couple.bride.fullName || wedding.couple.bride.nickname }}</dd>
          </div>
        </dl>
      </section>
      <section class="space-y-3 rounded-2xl border border-dashed border-brand-300 p-6">
        <h2 class="text-sm font-semibold text-brand-900">Segera hadir</h2>
        <ul class="flex flex-wrap gap-2">
          <li v-for="item in comingSoon" :key="item" class="rounded-full bg-brand-100 px-3 py-1 text-xs text-brand-700">
            {{ item }}
          </li>
        </ul>
      </section>
    </aside>
  </div>
</template>
