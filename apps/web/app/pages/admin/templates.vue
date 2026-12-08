<script setup lang="ts">
import { googleFontHref } from '@wedding/design-schema';
import {
  type AdminTemplateDto,
  type AdminTemplatesResponse,
  buildPlaceholderData,
  coupleSchema,
  eventsSchema,
} from '@wedding/types';

/** Back office: switch built-in templates on or off (admins listed in ADMIN_EMAILS only). */
definePageMeta({ middleware: 'auth' });
useHead({ title: 'Admin · Template', meta: [{ name: 'robots', content: 'noindex' }] });

const api = useApi();
const { data, error, refresh } = await useAsyncData('admin-templates', () => api<AdminTemplatesResponse>('/admin/templates'));
const forbidden = computed(() => apiStatus(error.value) === 403);

const filter = ref<'all' | 'active' | 'inactive'>('all');
const filters = [
  { id: 'all', label: 'Semua' },
  { id: 'active', label: 'Aktif' },
  { id: 'inactive', label: 'Nonaktif' },
] as const;
const templates = computed(() =>
  (data.value?.templates ?? []).filter((t) => filter.value === 'all' || t.isActive === (filter.value === 'active')),
);
const activeCount = computed(() => data.value?.templates.filter((t) => t.isActive).length ?? 0);
const inactiveCount = computed(() => (data.value?.templates.length ?? 0) - activeCount.value);

// ---------------- thumbnails, with a sample couple
const sample = buildPlaceholderData({
  timezone: 'Asia/Jakarta',
  couple: coupleSchema.parse({
    groom: { nickname: 'Dimas', fullName: 'Dimas Prasetyo', fatherName: 'Bapak Hartono', motherName: 'Ibu Sri Wahyuni', childOrder: 'Putra pertama dari' },
    bride: { nickname: 'Ayu', fullName: 'Ayu Lestari', fatherName: 'Bapak Suryadi', motherName: 'Ibu Rahmawati', childOrder: 'Putri kedua dari' },
  }),
  events: eventsSchema.parse({
    events: [
      { kind: 'akad', name: 'Akad Nikah', date: '2027-07-10', startTime: '08:00', venueName: 'Masjid Agung Al-Falah', address: 'Jl. Merdeka No. 12, Bandung' },
      { kind: 'resepsi', name: 'Resepsi', date: '2027-07-10', startTime: '11:00', venueName: 'Gedung Serbaguna', address: 'Jl. Tamansari No. 73, Bandung' },
    ],
  }).events,
});
const fontLinks = computed(() => {
  const families = new Set<string>();
  for (const t of data.value?.templates ?? []) Object.values(t.variants[0]!.theme.fonts).forEach((f) => families.add(f));
  families.add('Noto Sans Javanese');
  return [...families].sort().map(googleFontHref);
});
useHead(() => ({ link: fontLinks.value.map((href) => ({ rel: 'stylesheet' as const, href })) }));

// ---------------- switching
const saving = ref<string | null>(null);
const saveError = ref('');
async function toggle(t: AdminTemplateDto) {
  saveError.value = '';
  saving.value = t.id;
  try {
    const updated = await api<AdminTemplateDto>(`/admin/templates/${t.id}`, { method: 'PUT', body: { isActive: !t.isActive } });
    Object.assign(t, updated);
  } catch (err) {
    saveError.value = `${t.name}: ${apiErrorMessage(err)}`;
  } finally {
    saving.value = null;
  }
}

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
</script>

<template>
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <AdminNav title="Template" />

    <UiAlert v-if="forbidden" tone="error">Halaman ini khusus admin (ADMIN_EMAILS di .env API).</UiAlert>
    <UiAlert v-else-if="error" tone="error">
      {{ apiErrorMessage(error) }}
      <button type="button" class="ml-1 font-semibold underline" @click="refresh()">Coba lagi</button>
    </UiAlert>

    <template v-if="data">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="max-w-2xl text-sm text-brand-700">
          Template nonaktif hilang dari galeri dan tidak bisa dipilih lagi. Undangan yang sudah memakainya tetap tampil
          seperti biasa.
        </p>
        <div class="flex gap-1" role="group" aria-label="Saring status">
          <button
            v-for="f in filters"
            :key="f.id"
            type="button"
            class="rounded-full border px-3 py-1.5 text-sm"
            :class="filter === f.id ? 'border-brand-700 bg-brand-700 text-white' : 'border-brand-100 bg-white text-brand-700 hover:bg-brand-50'"
            :aria-pressed="filter === f.id"
            @click="filter = f.id"
          >
            {{ f.label }}
            <span class="opacity-70">{{ f.id === 'all' ? data.templates.length : f.id === 'active' ? activeCount : inactiveCount }}</span>
          </button>
        </div>
      </div>

      <UiAlert v-if="saveError" tone="error">{{ saveError }}</UiAlert>

      <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <li
          v-for="t in templates"
          :key="t.id"
          class="flex flex-col overflow-hidden rounded-2xl border bg-white"
          :class="t.isActive ? 'border-brand-100' : 'border-dashed border-brand-300'"
        >
          <div class="relative aspect-[9/13] overflow-hidden bg-brand-50" :class="{ 'opacity-50 grayscale': !t.isActive }">
            <div class="pointer-events-none absolute inset-x-0 top-0">
              <InvitationRenderer :document="t.preview" :data="sample" :animate="false" />
            </div>
          </div>
          <div class="flex flex-1 flex-col gap-2 p-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="font-semibold text-brand-900">{{ t.name }}</h2>
                <p class="text-xs text-brand-500">{{ t.categoryLabel }} · {{ t.variants.length }} varian</p>
              </div>
              <span
                class="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold"
                :class="t.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-brand-100 text-brand-700'"
              >
                {{ t.isActive ? 'Aktif' : 'Nonaktif' }}
              </span>
            </div>
            <p class="text-sm text-brand-700">
              Dipakai {{ t.designCount }} desain
            </p>
            <p v-if="t.updatedAt" class="text-xs text-brand-500">Diubah {{ dateTime.format(new Date(t.updatedAt)) }}</p>
            <div class="mt-auto pt-2">
              <UiButton
                block
                :variant="t.isActive ? 'secondary' : 'primary'"
                :loading="saving === t.id"
                :disabled="saving !== null && saving !== t.id"
                @click="toggle(t)"
              >
                {{ t.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
              </UiButton>
            </div>
          </div>
        </li>
      </ul>
      <p v-if="!templates.length" class="text-center text-sm text-brand-500">Tidak ada template di saringan ini.</p>
    </template>
  </main>
</template>
