<script setup lang="ts">
import {
  hexColorSchema,
  type SectionKind,
  THEME_COLOR_TOKENS,
  THEME_FONT_TOKENS,
  type ThemeColorToken,
  type ThemeFontToken,
} from '@wedding/design-schema';
import type {
  DesignResponse,
  DesignVersionDto,
  DesignVersionListResponse,
  DesignVersionResponse,
} from '@wedding/types';

/**
 * Design overview: theme, structure and version history. The canvas editor lives at /editor/[id].
 */
const wedding = useWedding();
const api = useApi();
const editor = useDesignEditor(() => wedding.value.id);
const doc = editor.document;

// ---------------- Save status ----------------
const statusText = computed(() => {
  switch (editor.status.value) {
    case 'loading':
      return 'Memuat desain…';
    case 'pending':
      return 'Ada perubahan yang belum tersimpan';
    case 'saving':
      return 'Menyimpan…';
    case 'saved':
      return `Tersimpan · revisi ${editor.revision.value}`;
    case 'error':
      return 'Gagal menyimpan';
    case 'conflict':
      return 'Diubah di tempat lain';
  }
  return '';
});
const statusDot = computed(
  () =>
    ({
      loading: 'bg-brand-300 animate-pulse',
      pending: 'bg-amber-400',
      saving: 'bg-amber-400 animate-pulse',
      saved: 'bg-emerald-500',
      error: 'bg-rose-500',
      conflict: 'bg-rose-500',
    })[editor.status.value],
);

// ---------------- Theme ----------------
const COLOR_LABELS: Record<ThemeColorToken, string> = {
  primary: 'Utama',
  secondary: 'Sekunder',
  accent: 'Aksen',
  background: 'Latar',
  surface: 'Permukaan',
  text: 'Teks',
  muted: 'Teks redup',
};
const FONT_LABELS: Record<ThemeFontToken, string> = {
  heading: 'Font judul',
  body: 'Font isi',
  script: 'Font hias',
};

/** Raw text of the hex/font inputs, so a half-typed value is not saved. */
const colorDrafts = reactive<Partial<Record<ThemeColorToken, string>>>({});
const fontDrafts = reactive<Partial<Record<ThemeFontToken, string>>>({});

function colorValue(token: ThemeColorToken): string {
  return colorDrafts[token] ?? doc.value?.theme.colors[token] ?? '';
}
function setColor(token: ThemeColorToken, value: string) {
  colorDrafts[token] = value;
  if (hexColorSchema.safeParse(value).success) {
    delete colorDrafts[token];
    editor.update((d) => {
      d.theme.colors[token] = value;
    });
  }
}
const colorInvalid = (token: ThemeColorToken) => colorDrafts[token] !== undefined;
/** <input type="color"> only understands #rrggbb. */
const pickerValue = (token: ThemeColorToken) => {
  const v = doc.value?.theme.colors[token] ?? '#000000';
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : '#000000';
};

function fontValue(token: ThemeFontToken): string {
  return fontDrafts[token] ?? doc.value?.theme.fonts[token] ?? '';
}
function setFont(token: ThemeFontToken, value: string) {
  fontDrafts[token] = value;
  const trimmed = value.trim();
  if (trimmed.length > 0 && trimmed.length <= 100) {
    delete fontDrafts[token];
    editor.update((d) => {
      d.theme.fonts[token] = trimmed;
    });
  }
}

// ---------------- Structure summary ----------------
const SECTION_LABELS: Record<SectionKind, string> = {
  cover: 'Sampul',
  opening: 'Pembuka',
  couple: 'Mempelai',
  event: 'Acara',
  countdown: 'Hitung mundur',
  story: 'Cerita',
  gallery: 'Galeri',
  rsvp: 'RSVP',
  wishes: 'Ucapan',
  gift: 'Amplop digital',
  closing: 'Penutup',
  custom: 'Bebas',
};
const sectionCount = computed(() => doc.value?.sections.length ?? 0);

// ---------------- Versions ----------------
const versions = ref<DesignVersionDto[]>([]);
const versionsError = ref('');
const versionLabel = ref('');
const savingVersion = ref(false);
const confirmRestoreId = ref<string | null>(null);
const restoring = ref(false);
const versionMessage = ref<{ tone: 'success' | 'error'; text: string } | null>(null);

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

async function loadVersions() {
  versionsError.value = '';
  try {
    versions.value = (
      await api<DesignVersionListResponse>(`/weddings/${wedding.value.id}/design/versions`)
    ).versions;
  } catch (err) {
    versionsError.value = apiErrorMessage(err);
  }
}

async function saveVersion() {
  versionMessage.value = null;
  savingVersion.value = true;
  try {
    // Snapshot what is on screen, not what was saved a moment ago.
    await editor.flush();
    if (editor.status.value !== 'saved') {
      versionMessage.value = {
        tone: 'error',
        text: 'Desain belum tersimpan, jadi versi belum bisa dibuat. Coba simpan lagi dulu.',
      };
      return;
    }
    const res = await api<DesignVersionResponse>(`/weddings/${wedding.value.id}/design/versions`, {
      method: 'POST',
      body: { label: versionLabel.value },
    });
    versions.value = [res.version, ...versions.value];
    versionLabel.value = '';
    versionMessage.value = { tone: 'success', text: 'Versi tersimpan.' };
  } catch (err) {
    versionMessage.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    savingVersion.value = false;
  }
}

async function restore(version: DesignVersionDto) {
  versionMessage.value = null;
  restoring.value = true;
  try {
    await editor.flush();
    const res = await api<DesignResponse>(
      `/weddings/${wedding.value.id}/design/versions/${version.id}/restore`,
      { method: 'POST' },
    );
    editor.apply(res.design);
    Object.keys(colorDrafts).forEach((k) => delete colorDrafts[k as ThemeColorToken]);
    Object.keys(fontDrafts).forEach((k) => delete fontDrafts[k as ThemeFontToken]);
    versionMessage.value = {
      tone: 'success',
      text: 'Versi dipulihkan. Desain sebelumnya disimpan sebagai versi otomatis.',
    };
    await loadVersions();
  } catch (err) {
    versionMessage.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    restoring.value = false;
    confirmRestoreId.value = null;
  }
}

onMounted(loadVersions);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="flex items-center gap-2 text-sm text-brand-700" aria-live="polite">
        <span class="size-2.5 rounded-full" :class="statusDot" aria-hidden="true" />
        {{ statusText }}
      </p>
      <UiButton v-if="editor.status.value === 'error'" variant="secondary" @click="editor.retry()">
        Coba simpan lagi
      </UiButton>
    </div>

    <UiAlert v-if="editor.status.value === 'error' && editor.errorMessage.value" tone="error">
      {{ editor.errorMessage.value }} Perubahanmu masih ada di layar ini.
    </UiAlert>
    <UiAlert v-if="editor.status.value === 'conflict'" tone="error">
      Desain ini baru saja disimpan dari tab atau perangkat lain. Muat ulang untuk melanjutkan dari
      versi terbaru (perubahan terakhir di layar ini tidak ikut tersimpan).
      <button type="button" class="ml-1 font-semibold underline" @click="editor.reload()">Muat ulang</button>
    </UiAlert>

    <section class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-100 bg-white p-6">
      <div class="space-y-1">
        <h2 class="text-lg font-semibold text-brand-900">Editor desain</h2>
        <p class="text-sm text-brand-700">
          Atur teks, bentuk, gambar, dan layer di setiap section. Tema dan riwayat versi ada di halaman ini.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink
          :to="`/preview/${wedding.id}`"
          class="rounded-lg border border-brand-300 bg-white px-4 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-50"
        >
          Pratinjau
        </NuxtLink>
        <NuxtLink
          :to="`/editor/${wedding.id}`"
          class="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
        >
          Buka editor
        </NuxtLink>
      </div>
    </section>

    <div v-if="doc" class="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div class="space-y-6">
        <!-- Theme -->
        <section class="space-y-5 rounded-2xl border border-brand-100 bg-white p-6">
          <h2 class="text-lg font-semibold text-brand-900">Tema</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-for="token in THEME_COLOR_TOKENS" :key="token" class="space-y-1.5">
              <label :for="`color-${token}`" class="block text-sm font-medium text-brand-900">
                {{ COLOR_LABELS[token] }}
              </label>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  :value="pickerValue(token)"
                  :aria-label="`Pilih warna ${COLOR_LABELS[token]}`"
                  class="size-10 shrink-0 cursor-pointer rounded-lg border border-brand-100 bg-white p-1"
                  @input="setColor(token, ($event.target as HTMLInputElement).value)"
                />
                <input
                  :id="`color-${token}`"
                  :value="colorValue(token)"
                  type="text"
                  spellcheck="false"
                  class="min-w-0 flex-1 rounded-lg border px-3 py-2 font-mono text-sm outline-none focus:ring-4"
                  :class="
                    colorInvalid(token)
                      ? 'border-rose-400 focus:ring-rose-100'
                      : 'border-brand-100 focus:border-brand-500 focus:ring-brand-100'
                  "
                  :aria-invalid="colorInvalid(token) ? 'true' : undefined"
                  @input="setColor(token, ($event.target as HTMLInputElement).value)"
                />
              </div>
              <p v-if="colorInvalid(token)" class="text-xs text-rose-600">Format #rrggbb, belum disimpan.</p>
            </div>
          </div>
          <div class="grid gap-4 sm:grid-cols-3">
            <UiTextField
              v-for="token in THEME_FONT_TOKENS"
              :key="token"
              :model-value="fontValue(token)"
              :label="FONT_LABELS[token]"
              :error="fontDrafts[token] !== undefined ? 'Wajib diisi (maks. 100 karakter)' : undefined"
              @update:model-value="setFont(token, $event)"
            />
          </div>
        </section>

        <!-- Preview -->
        <section
          class="space-y-3 rounded-2xl border border-brand-100 p-8 text-center"
          :style="{ background: doc.theme.colors.background, color: doc.theme.colors.text }"
          aria-label="Pratinjau tema"
        >
          <p
            class="text-xs tracking-[0.3em] uppercase"
            :style="{ color: doc.theme.colors.muted, fontFamily: doc.theme.fonts.body }"
          >
            The Wedding of
          </p>
          <p class="text-4xl" :style="{ color: doc.theme.colors.primary, fontFamily: doc.theme.fonts.script }">
            {{ wedding.couple.groom.nickname }} &amp; {{ wedding.couple.bride.nickname }}
          </p>
          <div class="mx-auto h-px w-24" :style="{ background: doc.theme.colors.accent }" />
          <div
            class="mx-auto max-w-sm rounded-xl p-4 text-sm"
            :style="{ background: doc.theme.colors.surface, fontFamily: doc.theme.fonts.body }"
          >
            <p class="text-lg" :style="{ fontFamily: doc.theme.fonts.heading, color: doc.theme.colors.secondary }">
              Akad Nikah
            </p>
            <p>Sabtu, 12 Desember 2026 · 08.00 WIB</p>
          </div>
        </section>

        <!-- Structure -->
        <section class="space-y-3 rounded-2xl border border-brand-100 bg-white p-6">
          <h2 class="text-lg font-semibold text-brand-900">Struktur ({{ sectionCount }} section)</h2>
          <ol class="divide-y divide-brand-100 text-sm">
            <li v-for="(section, i) in doc.sections" :key="section.id" class="flex justify-between gap-3 py-2">
              <span class="text-brand-900">{{ i + 1 }}. {{ section.name ?? SECTION_LABELS[section.kind] }}</span>
              <span class="text-brand-500">{{ section.elements.length }} elemen · tinggi {{ section.height }}</span>
            </li>
          </ol>
        </section>
      </div>

      <!-- Versions -->
      <aside class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6 lg:self-start">
        <h2 class="text-lg font-semibold text-brand-900">Riwayat versi</h2>
        <UiAlert v-if="versionMessage" :tone="versionMessage.tone">{{ versionMessage.text }}</UiAlert>
        <form class="space-y-3" @submit.prevent="saveVersion">
          <UiTextField v-model="versionLabel" label="Nama versi (opsional)" placeholder="Mis. Warna sage" />
          <UiButton type="submit" variant="secondary" block :loading="savingVersion">Simpan versi</UiButton>
        </form>

        <UiAlert v-if="versionsError" tone="error">{{ versionsError }}</UiAlert>
        <p v-else-if="!versions.length" class="text-sm text-brand-500">Belum ada versi.</p>
        <ul v-else class="max-h-[28rem] divide-y divide-brand-100 overflow-y-auto">
          <li v-for="version in versions" :key="version.id" class="space-y-1 py-3">
            <div class="flex items-start justify-between gap-2">
              <p class="text-sm font-medium text-brand-900">
                {{ version.label ?? (version.kind === 'manual' ? 'Versi tanpa nama' : 'Simpanan otomatis') }}
              </p>
              <span
                class="shrink-0 rounded-full px-2 py-0.5 text-[11px]"
                :class="version.kind === 'manual' ? 'bg-brand-100 text-brand-900' : 'bg-brand-50 text-brand-500'"
              >
                {{ version.kind === 'manual' ? 'Manual' : 'Otomatis' }}
              </span>
            </div>
            <p class="text-xs text-brand-500">
              {{ dateFormat.format(new Date(version.createdAt)) }} · revisi {{ version.revision }} ·
              {{ Math.max(1, Math.round(version.sizeBytes / 1024)) }} KB
            </p>
            <div v-if="confirmRestoreId === version.id" class="flex flex-wrap items-center gap-2 pt-1">
              <span class="text-xs text-brand-700">Ganti desain sekarang dengan versi ini?</span>
              <UiButton :loading="restoring" @click="restore(version)">Pulihkan</UiButton>
              <UiButton variant="ghost" :disabled="restoring" @click="confirmRestoreId = null">Batal</UiButton>
            </div>
            <button
              v-else
              type="button"
              class="text-xs font-semibold text-brand-700 underline hover:text-brand-900"
              @click="confirmRestoreId = version.id"
            >
              Pulihkan versi ini
            </button>
          </li>
        </ul>
      </aside>
    </div>
  </div>
</template>
