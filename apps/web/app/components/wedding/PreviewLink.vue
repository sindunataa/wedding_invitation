<script setup lang="ts">
import { PREVIEW_LINK_DAYS, type WeddingResponse } from '@wedding/types';

/** Make, copy, renew or remove the shareable preview link (/pratinjau/<token>). */
const wedding = useWedding();
const api = useApi();
const config = useRuntimeConfig();

const link = computed(() => wedding.value.previewLink);
const url = computed(() => (link.value ? `${config.public.siteUrl}/pratinjau/${link.value.token}` : ''));
const until = computed(() =>
  link.value
    ? new Date(link.value.expiresAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
    : '',
);
const pending = ref(false);
const error = ref('');
const copied = ref(false);

async function change(method: 'POST' | 'DELETE') {
  if (method === 'POST' && link.value && !confirm('Buat link baru? Link lama langsung tidak bisa dibuka.')) return;
  error.value = '';
  pending.value = true;
  try {
    const res = await api<WeddingResponse>(`/weddings/${wedding.value.id}/preview-link`, { method });
    wedding.value = res.wedding;
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    pending.value = false;
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(url.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    copied.value = false;
  }
}
</script>

<template>
  <section class="space-y-3 rounded-2xl border border-brand-100 bg-white p-6">
    <h2 class="text-lg font-semibold text-brand-900">Bagikan pratinjau</h2>
    <p class="text-sm text-brand-700">
      Minta pendapat keluarga sebelum undangan terbit. Pratinjau diberi tanda "PRATINJAU", konfirmasi kehadiran dan
      ucapan dinonaktifkan, dan link berlaku {{ PREVIEW_LINK_DAYS }} hari.
    </p>
    <UiAlert v-if="error" tone="error">{{ error }}</UiAlert>
    <template v-if="link">
      <div class="flex flex-wrap items-center gap-2">
        <a
          :href="url"
          target="_blank"
          rel="noopener"
          class="min-w-0 flex-1 truncate rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-900 underline"
        >
          {{ url }}
        </a>
        <UiButton variant="secondary" @click="copy">{{ copied ? 'Tersalin' : 'Salin' }}</UiButton>
      </div>
      <p class="text-xs text-brand-500">Berlaku sampai {{ until }}.</p>
      <div class="flex flex-wrap gap-2">
        <UiButton variant="ghost" :loading="pending" @click="change('POST')">Buat link baru</UiButton>
        <UiButton variant="ghost" :disabled="pending" @click="change('DELETE')">Hapus link</UiButton>
      </div>
    </template>
    <UiButton v-else variant="secondary" :loading="pending" @click="change('POST')">Buat link pratinjau</UiButton>
  </section>
</template>
