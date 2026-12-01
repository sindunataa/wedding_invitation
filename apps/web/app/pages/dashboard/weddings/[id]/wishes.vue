<script setup lang="ts">
import type { OwnerWishDto, OwnerWishListResponse } from '@wedding/types';

const wedding = useWedding();
const api = useApi();

const { data, error, refresh, status } = await useAsyncData(`wishes:${wedding.value.id}`, () =>
  api<OwnerWishListResponse>(`/weddings/${wedding.value.id}/wishes`),
);

const filter = ref<'all' | 'visible' | 'hidden' | 'media'>('all');
const shown = computed(() =>
  (data.value?.wishes ?? []).filter((w) =>
    filter.value === 'visible' ? !w.hidden : filter.value === 'hidden' ? w.hidden : filter.value === 'media' ? !!w.media : true,
  ),
);
const filters = computed(() => {
  const c = data.value?.counts;
  return [
    { id: 'all' as const, label: `Semua (${c?.total ?? 0})` },
    { id: 'visible' as const, label: `Tampil (${(c?.total ?? 0) - (c?.hidden ?? 0)})` },
    { id: 'hidden' as const, label: `Disembunyikan (${c?.hidden ?? 0})` },
    { id: 'media' as const, label: `Suara/video (${(c?.audio ?? 0) + (c?.video ?? 0)})` },
  ];
});

const busy = ref<string | null>(null);
const confirmDelete = ref<string | null>(null);
const actionError = ref('');
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function patchLocal(updated: OwnerWishDto) {
  if (!data.value) return;
  const before = data.value.wishes.find((w) => w.id === updated.id);
  data.value.wishes = data.value.wishes.map((w) => (w.id === updated.id ? updated : w));
  if (before && before.hidden !== updated.hidden) data.value.counts.hidden += updated.hidden ? 1 : -1;
}

async function setHidden(wish: OwnerWishDto, hidden: boolean) {
  busy.value = wish.id;
  actionError.value = '';
  try {
    patchLocal(await api<OwnerWishDto>(`/weddings/${wedding.value.id}/wishes/${wish.id}`, { method: 'PATCH', body: { hidden } }));
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  } finally {
    busy.value = null;
  }
}

async function remove(wish: OwnerWishDto) {
  busy.value = wish.id;
  actionError.value = '';
  try {
    await api(`/weddings/${wedding.value.id}/wishes/${wish.id}`, { method: 'DELETE' });
    await refresh();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  } finally {
    busy.value = null;
    confirmDelete.value = null;
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="space-y-1">
        <h2 class="text-lg font-semibold text-brand-900">Ucapan tamu</h2>
        <p class="text-sm text-brand-700">
          Tamu mengirim ucapan lewat widget Ucapan di undangan. Yang disembunyikan tidak tampil ke tamu lain.
        </p>
      </div>
      <UiButton variant="secondary" :loading="status === 'pending'" @click="refresh()">Muat ulang</UiButton>
    </div>

    <div class="flex flex-wrap gap-1" role="group" aria-label="Saring ucapan">
      <button
        v-for="f in filters"
        :key="f.id"
        type="button"
        class="rounded-full border px-3 py-1.5 text-sm"
        :class="filter === f.id ? 'border-brand-700 bg-brand-700 text-white' : 'border-brand-100 bg-white text-brand-700'"
        :aria-pressed="filter === f.id"
        @click="filter = f.id"
      >
        {{ f.label }}
      </button>
    </div>

    <UiAlert v-if="error" tone="error">{{ apiErrorMessage(error) }}</UiAlert>
    <UiAlert v-if="actionError" tone="error">{{ actionError }}</UiAlert>
    <p v-if="!error && !shown.length" class="rounded-2xl border border-dashed border-brand-300 bg-white p-6 text-center text-sm text-brand-700">
      {{ data?.counts.total ? 'Tidak ada ucapan di filter ini.' : 'Belum ada ucapan. Tambahkan widget Ucapan di editor lalu publikasikan undangan.' }}
    </p>

    <ul class="grid gap-3 md:grid-cols-2">
      <li
        v-for="wish in shown"
        :key="wish.id"
        class="flex gap-3 rounded-2xl border bg-white p-4"
        :class="wish.hidden ? 'border-dashed border-brand-300 opacity-70' : 'border-brand-100'"
      >
        <video
          v-if="wish.media?.kind === 'video'"
          :src="wish.media.url"
          controls
          playsinline
          preload="metadata"
          class="size-28 shrink-0 rounded-full bg-black object-cover"
        />
        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <p class="font-semibold text-brand-900">{{ wish.guestName }}</p>
            <span v-if="wish.hidden" class="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-700">Disembunyikan</span>
          </div>
          <p class="text-xs text-brand-500">{{ dateFormat.format(new Date(wish.createdAt)) }}</p>
          <p v-if="wish.message" class="text-sm whitespace-pre-line break-words text-brand-900">{{ wish.message }}</p>
          <audio v-if="wish.media?.kind === 'audio'" :src="wish.media.url" controls preload="none" class="w-full" />
          <div class="flex flex-wrap gap-2 pt-1">
            <UiButton variant="secondary" :loading="busy === wish.id" @click="setHidden(wish, !wish.hidden)">
              {{ wish.hidden ? 'Tampilkan' : 'Sembunyikan' }}
            </UiButton>
            <template v-if="confirmDelete === wish.id">
              <button
                type="button"
                class="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white"
                :disabled="busy === wish.id"
                @click="remove(wish)"
              >
                Ya, hapus
              </button>
              <UiButton variant="ghost" @click="confirmDelete = null">Batal</UiButton>
            </template>
            <UiButton v-else variant="ghost" @click="confirmDelete = wish.id">Hapus</UiButton>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
