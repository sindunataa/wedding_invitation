<script setup lang="ts">
import { DESIGN_SCHEMA_VERSION, parseDesign, SAMPLE_DESIGN } from '@wedding/design-schema';
import type { HealthResponse } from '@wedding/types';

const config = useRuntimeConfig();

// Fetched in the browser so CORS between web (3000) and api (3001) is exercised too.
const {
  data: health,
  error,
  status,
  refresh,
} = useFetch<HealthResponse>('/health', {
  baseURL: config.public.apiBase,
  server: false,
  // The API answers 503 with a normal body when a dependency is down; show that body.
  ignoreResponseError: true,
});

// Proves the shared schema package works in the web bundle.
const sample = parseDesign(SAMPLE_DESIGN);
const sampleSummary = sample.success
  ? `${sample.data.sections.length} section, ${sample.data.sections.reduce((n, s) => n + s.elements.length, 0)} elemen`
  : `tidak valid (${sample.issues.length} masalah)`;

type Tone = 'ok' | 'bad' | 'wait';

const apiState = computed<{ tone: Tone; label: string }>(() => {
  if (status.value === 'pending' || status.value === 'idle') return { tone: 'wait', label: 'Memeriksa…' };
  if (error.value || !health.value) return { tone: 'bad', label: 'Tidak terhubung' };
  return health.value.status === 'ok'
    ? { tone: 'ok', label: 'Normal' }
    : { tone: 'bad', label: 'Bermasalah' };
});

const dbState = computed<{ tone: Tone; label: string; detail?: string }>(() => {
  const db = health.value?.checks.database;
  if (!db) return { tone: apiState.value.tone === 'wait' ? 'wait' : 'bad', label: '—' };
  return db.status === 'up'
    ? { tone: 'ok', label: 'Terhubung', detail: `${db.latencyMs ?? 0} ms` }
    : { tone: 'bad', label: 'Terputus', detail: db.error };
});

const toneClass: Record<Tone, string> = {
  ok: 'bg-emerald-500',
  bad: 'bg-rose-500',
  wait: 'bg-amber-400 animate-pulse',
};

const nextSteps = [
  'Phase 1 — Register, login, profil',
  'Phase 2 — Kelola wedding (buat, ubah, publish)',
  'Phase 3 — Simpan & muat Design JSON + versi',
  'Phase 4 — Editor canvas',
];
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-4 py-12 sm:px-6">
    <header class="space-y-2">
      <p class="text-xs font-semibold tracking-[0.3em] text-brand-500 uppercase">Phase 0 · Fondasi</p>
      <h1 class="font-serif text-4xl text-brand-900">{{ config.public.appName }}</h1>
      <p class="text-brand-700">
        Monorepo Nuxt + NestJS sudah berjalan. Halaman ini memeriksa koneksi web → API → database.
      </p>
    </header>

    <section class="rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
      <div class="mb-4 flex items-center justify-between gap-4">
        <h2 class="text-lg font-semibold">Status sistem</h2>
        <button
          type="button"
          class="rounded-lg border border-brand-300 px-3 py-1.5 text-sm text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
          :disabled="status === 'pending'"
          @click="refresh()"
        >
          Periksa ulang
        </button>
      </div>

      <dl class="divide-y divide-brand-100">
        <div class="flex items-start justify-between gap-4 py-3">
          <dt class="text-brand-700">API</dt>
          <dd class="flex items-center gap-2 text-right">
            <span class="size-2.5 shrink-0 rounded-full" :class="toneClass[apiState.tone]" />
            <span>{{ apiState.label }}</span>
          </dd>
        </div>
        <div class="flex items-start justify-between gap-4 py-3">
          <dt class="text-brand-700">PostgreSQL</dt>
          <dd class="min-w-0 text-right">
            <div class="flex items-center justify-end gap-2">
              <span class="size-2.5 shrink-0 rounded-full" :class="toneClass[dbState.tone]" />
              <span>{{ dbState.label }}</span>
            </div>
            <p v-if="dbState.detail" class="mt-1 text-sm break-words text-brand-500">{{ dbState.detail }}</p>
          </dd>
        </div>
        <div class="flex items-start justify-between gap-4 py-3">
          <dt class="text-brand-700">Design JSON</dt>
          <dd class="text-right">
            <div>schema v{{ DESIGN_SCHEMA_VERSION }}</div>
            <p class="mt-1 text-sm text-brand-500">Contoh: {{ sampleSummary }}</p>
          </dd>
        </div>
        <div v-if="health" class="flex items-start justify-between gap-4 py-3">
          <dt class="text-brand-700">Versi API</dt>
          <dd class="text-right">{{ health.version }} · uptime {{ health.uptimeSeconds }} dtk</dd>
        </div>
      </dl>

      <p v-if="error && !health" class="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
        API tidak bisa dihubungi di <code>{{ config.public.apiBase }}</code>. Pastikan
        <code>pnpm dev</code> berjalan dan port 3001 bebas.
      </p>
    </section>

    <section class="space-y-3">
      <h2 class="text-lg font-semibold">Berikutnya</h2>
      <ol class="list-decimal space-y-1 pl-5 text-brand-700">
        <li v-for="step in nextSteps" :key="step">{{ step }}</li>
      </ol>
    </section>
  </main>
</template>
