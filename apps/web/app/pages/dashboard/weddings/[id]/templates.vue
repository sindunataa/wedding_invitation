<script setup lang="ts">
import { googleFontHref } from '@wedding/design-schema';
import {
  buildPlaceholderData,
  type DesignResponse,
  type TemplateListResponse,
  type TemplateSummaryDto,
} from '@wedding/types';

const wedding = useWedding();
const api = useApi();

// ---------------- filters
const search = ref('');
const query = ref('');
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, (value) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => (query.value = value.trim()), 300);
});
const category = ref('');
const favoritesOnly = ref(false);

const { data, error, refresh, status } = await useAsyncData(
  'templates',
  () =>
    api<TemplateListResponse>('/templates', {
      query: {
        q: query.value || undefined,
        category: category.value || undefined,
        favorites: favoritesOnly.value ? '1' : undefined,
      },
    }),
  { watch: [query, category, favoritesOnly] },
);

// ---------------- thumbnails
const placeholderData = computed(() => buildPlaceholderData(wedding.value));
const variantOf = reactive<Record<string, string>>({});
const currentVariant = (t: TemplateSummaryDto) => t.variants.find((v) => v.id === variantOf[t.id]) ?? t.variants[0]!;
const thumbnail = (t: TemplateSummaryDto) => ({ ...t.preview, theme: currentVariant(t).theme });

const fontLinks = computed(() => {
  const families = new Set<string>();
  for (const t of data.value?.templates ?? []) {
    for (const v of t.variants) Object.values(v.theme.fonts).forEach((f) => families.add(f));
  }
  families.add('Noto Sans Javanese');
  return [...families].sort().map(googleFontHref);
});
useHead(() => ({ link: fontLinks.value.map((href) => ({ rel: 'stylesheet' as const, href })) }));

// ---------------- favourites
async function toggleFavorite(t: TemplateSummaryDto) {
  const next = !t.favorite;
  t.favorite = next;
  try {
    await api(`/templates/${t.id}/favorite`, { method: next ? 'PUT' : 'DELETE' });
    if (favoritesOnly.value && !next) await refresh();
  } catch {
    t.favorite = !next;
  }
}

// ---------------- apply
const confirmId = ref<string | null>(null);
const applying = ref(false);
const applyError = ref('');
async function apply(t: TemplateSummaryDto) {
  applyError.value = '';
  applying.value = true;
  try {
    await api<DesignResponse>(`/weddings/${wedding.value.id}/design/apply-template`, {
      method: 'POST',
      body: { templateId: t.id, variantId: currentVariant(t).id },
    });
    await navigateTo(`/editor/${wedding.value.id}`);
  } catch (err) {
    applyError.value = apiErrorMessage(err);
  } finally {
    applying.value = false;
  }
}

const previewLink = (t: TemplateSummaryDto) =>
  `/templates/${t.id}?wedding=${wedding.value.id}&variant=${currentVariant(t).id}`;
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-1">
      <h2 class="text-lg font-semibold text-brand-900">Pilih template</h2>
      <p class="text-sm text-brand-700">
        Pratinjau sudah memakai nama dan acara kalian. Memakai template mengganti desain saat ini; desain lama
        tetap bisa dipulihkan dari riwayat versi.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <input
        v-model="search"
        type="search"
        placeholder="Cari: jawa, elegan, berani…"
        aria-label="Cari template"
        class="min-w-0 flex-1 rounded-lg border border-brand-100 bg-white px-3 py-2 text-sm sm:max-w-xs"
      />
      <div class="flex flex-wrap gap-1" role="group" aria-label="Kategori">
        <button
          v-for="c in [{ id: '', label: 'Semua' }, ...(data?.categories ?? [])]"
          :key="c.id"
          type="button"
          class="rounded-full border px-3 py-1.5 text-sm"
          :class="category === c.id ? 'border-brand-700 bg-brand-700 text-white' : 'border-brand-100 bg-white text-brand-700 hover:bg-brand-50'"
          :aria-pressed="category === c.id"
          @click="category = c.id"
        >
          {{ c.label }}
        </button>
      </div>
      <label class="flex items-center gap-2 text-sm text-brand-700">
        <input v-model="favoritesOnly" type="checkbox" />
        Favorit saja
      </label>
    </div>

    <UiAlert v-if="applyError" tone="error">{{ applyError }}</UiAlert>
    <UiAlert v-if="error" tone="error">
      Template gagal dimuat. {{ apiErrorMessage(error) }}
      <button type="button" class="ml-1 font-semibold underline" @click="refresh()">Coba lagi</button>
    </UiAlert>
    <p v-else-if="status !== 'pending' && !data?.templates.length" class="text-sm text-brand-500">
      Tidak ada template yang cocok.
    </p>

    <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="t in data?.templates ?? []"
        :key="t.id"
        class="flex flex-col overflow-hidden rounded-2xl border border-brand-100 bg-white"
      >
        <NuxtLink :to="previewLink(t)" class="relative block aspect-[9/13] overflow-hidden bg-brand-50" :aria-label="`Pratinjau ${t.name}`">
          <div class="pointer-events-none absolute inset-x-0 top-0">
            <InvitationRenderer :document="thumbnail(t)" :data="placeholderData" :animate="false" />
          </div>
        </NuxtLink>
        <div class="flex flex-1 flex-col gap-3 p-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-semibold text-brand-900">{{ t.name }}</h3>
              <p class="text-xs text-brand-500">{{ t.categoryLabel }}</p>
            </div>
            <button
              type="button"
              class="rounded-full px-2 py-1 text-lg leading-none"
              :class="t.favorite ? 'text-rose-500' : 'text-brand-300 hover:text-rose-400'"
              :aria-pressed="t.favorite"
              :aria-label="t.favorite ? `Hapus ${t.name} dari favorit` : `Tambah ${t.name} ke favorit`"
              @click="toggleFavorite(t)"
            >
              {{ t.favorite ? '♥' : '♡' }}
            </button>
          </div>
          <p class="text-sm text-brand-700">{{ t.description }}</p>

          <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="`Variasi warna ${t.name}`">
            <button
              v-for="v in t.variants"
              :key="v.id"
              type="button"
              role="radio"
              :aria-checked="currentVariant(t).id === v.id"
              :title="v.name"
              class="flex items-center gap-1 rounded-full border p-1 pr-2 text-xs"
              :class="currentVariant(t).id === v.id ? 'border-brand-700' : 'border-brand-100'"
              @click="variantOf[t.id] = v.id"
            >
              <span class="flex">
                <span class="size-4 rounded-full border border-black/10" :style="{ background: v.theme.colors.background }" />
                <span class="-ml-1.5 size-4 rounded-full border border-black/10" :style="{ background: v.theme.colors.primary }" />
                <span class="-ml-1.5 size-4 rounded-full border border-black/10" :style="{ background: v.theme.colors.accent }" />
              </span>
              {{ v.name }}
            </button>
          </div>

          <div class="mt-auto flex flex-wrap gap-2 pt-1">
            <NuxtLink
              :to="previewLink(t)"
              class="rounded-lg border border-brand-300 bg-white px-3 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-50"
            >
              Pratinjau
            </NuxtLink>
            <template v-if="confirmId === t.id">
              <UiButton :loading="applying" @click="apply(t)">Ya, ganti desain</UiButton>
              <UiButton variant="ghost" :disabled="applying" @click="confirmId = null">Batal</UiButton>
            </template>
            <UiButton v-else @click="confirmId = t.id">Pakai</UiButton>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
