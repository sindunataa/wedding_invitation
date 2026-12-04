<script setup lang="ts">
import type { DesignElement, DesignSection, OrnamentInfo, SectionKind } from '@wedding/design-schema';
import { DEFAULT_OPENING_BUTTON, type Opening, type Presentation, presentationOf, resolveFont } from '@wedding/design-schema';
import * as ops from '@wedding/editor';
import { type AssetDto, buildPlaceholderData, type WeddingResponse } from '@wedding/types';

definePageMeta({ layout: 'editor', middleware: 'auth' });

const route = useRoute();
const api = useApi();
const weddingId = String(route.params.id);

const { data: wedding, error } = await useAsyncData(`editor-wedding:${weddingId}`, () =>
  api<WeddingResponse>(`/weddings/${weddingId}`).then((r) => r.wedding),
);
if (error.value || !wedding.value) {
  throw createError({ statusCode: 404, statusMessage: 'Undangan tidak ditemukan', fatal: true });
}
useHead({ title: () => `Editor · ${wedding.value?.title ?? ''}` });

const editor = useDesignEditor(weddingId);
const doc = editor.document;
const canvasRef = ref<{ isEditingText: () => boolean; refreshFonts: (f: Iterable<string>) => Promise<void> } | null>(null);

const sectionId = ref<string | null>(null);
const selectedId = ref<string | null>(null);
const zoom = ref<number | 'fit'>('fit');
const leftTab = ref<'sections' | 'layers' | 'media' | 'ornaments'>('layers');

// Side panels fold away. On narrow screens (phones, small tablets) they slide over the canvas as
// drawers, start closed, and only one is open at a time, so the canvas keeps the whole width.
const leftOpen = ref(true);
const rightOpen = ref(true);
const narrow = ref(false);
function togglePanel(side: 'left' | 'right') {
  const panel = side === 'left' ? leftOpen : rightOpen;
  panel.value = !panel.value;
  if (narrow.value && panel.value) (side === 'left' ? rightOpen : leftOpen).value = false;
}
function closeDrawers() {
  leftOpen.value = false;
  rightOpen.value = false;
}
let narrowQuery: MediaQueryList | undefined;
function onNarrowChange() {
  narrow.value = narrowQuery?.matches ?? false;
  leftOpen.value = !narrow.value;
  rightOpen.value = !narrow.value;
}
onMounted(() => {
  narrowQuery = window.matchMedia('(max-width: 1023.98px)');
  onNarrowChange();
  narrowQuery.addEventListener('change', onNarrowChange);
});
onBeforeUnmount(() => narrowQuery?.removeEventListener('change', onNarrowChange));

// Widgets offered in the "Tambah" menu.
const WIDGET_MENU = (['countdown', 'gallery', 'map', 'music', 'gift', 'story', 'wishes', 'rsvp', 'stream', 'video', 'dresscode'] as const).map((kind) => ({
  kind,
  label: `${WIDGET_ICONS[kind]} ${WIDGET_LABELS[kind]}`,
}));
function addWidget(kind: (typeof WIDGET_MENU)[number]['kind'] | '') {
  if (!sectionId.value || !kind) return;
  let id = '';
  editor.update((d) => (id = ops.addWidget(d, sectionId.value!, kind).id));
  selectedId.value = id || null;
  if (kind === 'gallery' || kind === 'music') leftTab.value = 'media';
}

const media = useWeddingAssets(weddingId);
onMounted(() => void media.load());

// Keep the active section and selection pointing at things that still exist (after undo, delete...).
watch(
  () => editor.version.value,
  () => {
    const d = doc.value;
    if (!d) return;
    if (!sectionId.value || !ops.findSection(d, sectionId.value)) sectionId.value = d.sections[0]?.id ?? null;
    if (selectedId.value && !ops.findElement(d, selectedId.value)) selectedId.value = null;
  },
  { immediate: true },
);

const section = computed<DesignSection | null>(() =>
  doc.value && sectionId.value ? (ops.findSection(doc.value, sectionId.value) ?? null) : null,
);
const selected = computed<DesignElement | null>(() =>
  doc.value && selectedId.value ? (ops.findElement(doc.value, selectedId.value)?.element ?? null) : null,
);
const placeholderData = computed(() => buildPlaceholderData(wedding.value!));

// ------------------------------------------------------------ actions

function addText(preset: ops.TextPreset) {
  if (!sectionId.value) return;
  let id = '';
  editor.update((d) => (id = ops.addText(d, sectionId.value!, preset).id));
  selectedId.value = id || null;
}
function addShape(shape: 'rect' | 'ellipse' | 'line') {
  if (!sectionId.value) return;
  let id = '';
  editor.update((d) => (id = ops.addShape(d, sectionId.value!, shape).id));
  selectedId.value = id || null;
}

const imageFormOpen = ref(false);
const newImageUrl = ref('');
const newImageError = computed(() =>
  newImageUrl.value && !/^https:\/\/\S+$/.test(newImageUrl.value) ? 'Harus alamat lengkap https://' : '',
);
function addImage() {
  if (!sectionId.value || !newImageUrl.value || newImageError.value) return;
  let id = '';
  editor.update((d) => (id = ops.addImage(d, sectionId.value!, newImageUrl.value).id));
  selectedId.value = id || null;
  newImageUrl.value = '';
  imageFormOpen.value = false;
}

// ------------------------------------------------------------ media

/** Uploads, then places the first new photo (or replaces the selected image). */
async function uploadMedia(files: File[]) {
  const uploaded = await media.upload(files);
  if (uploaded[0]) pickMedia(uploaded[0]);
}

const mediaHint = computed(() => {
  const s = selected.value;
  if (s?.type === 'widget' && s.widget.kind === 'gallery') return 'Klik foto untuk menambahkannya ke galeri yang dipilih.';
  if (s?.type === 'widget' && s.widget.kind === 'music') return 'Klik audio untuk memasangnya sebagai musik latar.';
  if (s?.type === 'image') return 'Klik foto atau video untuk mengisi slot gambar yang dipilih (video berputar tanpa suara).';
  return 'Klik foto untuk menambahkannya ke section; video menjadi latar section ini; audio menjadi musik latar.';
});

/**
 * A click in the media panel. Audio goes to the selected music widget (or a new one); photos go
 * to the selected gallery, replace the selected image, or become a new image. A video fills the
 * selected image (a moving photo, e.g. a backdrop), else becomes the section's background.
 */
function pickMedia(asset: AssetDto) {
  if (!sectionId.value) return;
  const current = selected.value;
  if (asset.kind === 'video' && current?.type === 'image') {
    editor.update((d) =>
      ops.updateElement(d, current.id, (el) => {
        if (el.type === 'image') el.src = asset.ref;
      }),
    );
    return;
  }
  if (asset.kind === 'video') {
    const id = sectionId.value;
    editor.update((d) => {
      const s = ops.findSection(d, id);
      if (s) s.background.video = asset.ref;
    });
    return;
  }
  if (asset.kind === 'audio') {
    if (current?.type === 'widget' && current.widget.kind === 'music') {
      editor.update((d) => ops.updateElement(d, current.id, (el) => {
        if (el.type === 'widget' && el.widget.kind === 'music') el.widget.src = asset.ref;
      }));
      return;
    }
    let musicId = '';
    editor.update((d) => {
      const el = ops.addWidget(d, sectionId.value!, 'music');
      if (el.widget.kind === 'music') el.widget.src = asset.ref;
      musicId = el.id;
    });
    selectedId.value = musicId || null;
    return;
  }
  if (current?.type === 'widget' && current.widget.kind === 'gallery') {
    editor.update((d) => ops.updateElement(d, current.id, (el) => {
      if (el.type === 'widget' && el.widget.kind === 'gallery' && !el.widget.images.includes(asset.ref) && el.widget.images.length < 60) {
        el.widget.images.push(asset.ref);
      }
    }));
    return;
  }
  const ratio = asset.height / asset.width;
  if (current?.type === 'image') {
    editor.update((d) =>
      ops.updateElement(d, current.id, (el) => {
        if (el.type !== 'image') return;
        el.src = asset.ref;
        el.alt = el.alt || asset.originalName.replace(/\.[^.]+$/, '');
      }),
    );
    return;
  }
  let id = '';
  editor.update((d) => {
    const el = ops.addImage(d, sectionId.value!, asset.ref, asset.originalName.replace(/\.[^.]+$/, ''));
    // Keep the photo's proportions, 600 units wide (or less for tall photos).
    el.width = Math.round(Math.min(600, 900 / ratio));
    el.height = Math.round(el.width * ratio);
    el.x = Math.round((d.canvas.width - el.width) / 2);
    id = el.id;
  });
  selectedId.value = id || null;
}

const ornamentHint = computed(() =>
  selected.value?.type === 'image' ? 'Klik ornamen untuk mengganti gambar yang dipilih.' : 'Klik ornamen untuk menambahkannya ke section.',
);

/** A click in the ornament panel: replaces the selected image, or adds the ornament to the section. */
function pickOrnament(ornament: OrnamentInfo) {
  if (!sectionId.value) return;
  const src = `ornament:${ornament.id}` as const;
  const ratio = ornament.height / ornament.width;
  const current = selected.value;
  if (current?.type === 'image') {
    editor.update((d) =>
      ops.updateElement(d, current.id, (el) => {
        if (el.type !== 'image') return;
        // An ornament keeps its own proportions (same width, new height).
        if (el.src.startsWith('ornament:')) el.height = Math.max(1, Math.round(el.width * ratio));
        el.src = src;
        el.fit = 'contain';
      }),
    );
    return;
  }
  let id = '';
  editor.update((d) => {
    const el = ops.addImage(d, sectionId.value!, src, '');
    el.name = ornament.name;
    el.fit = 'contain';
    el.width = Math.round(Math.min(500, ornament.width, 700 / ratio));
    el.height = Math.max(1, Math.round(el.width * ratio));
    el.x = Math.round((d.canvas.width - el.width) / 2);
    id = el.id;
  });
  selectedId.value = id || null;
}

async function removeMedia(asset: AssetDto, force: boolean) {
  try {
    await media.remove(asset.id, force);
  } catch (err) {
    if (apiStatus(err) === 409 && window.confirm(`${apiErrorMessage(err)}\n\nHapus paksa? Gambar di desain akan kosong.`)) {
      await removeMedia(asset, true);
    } else if (apiStatus(err) !== 409) {
      window.alert(apiErrorMessage(err));
    }
  }
}

function removeSelected() {
  const id = selectedId.value;
  if (!id) return;
  editor.update((d) => ops.removeElement(d, id));
  selectedId.value = null;
}
function duplicateSelected() {
  const id = selectedId.value;
  if (!id) return;
  let copyId = '';
  editor.update((d) => (copyId = ops.duplicateElement(d, id)?.id ?? ''));
  if (copyId) selectedId.value = copyId;
}

function onTransform(id: string, geometry: ops.Geometry, fontSize?: number) {
  editor.update((d) =>
    ops.updateElement(d, id, (el) => {
      Object.assign(el, geometry);
      if (fontSize !== undefined && el.type === 'text') el.style.fontSize = fontSize;
    }),
  );
}
function onTextEdit(id: string, content: string) {
  const current = doc.value && ops.findElement(doc.value, id)?.element;
  if (current?.type !== 'text' || current.content === content) return;
  editor.update((d) =>
    ops.updateElement(d, id, (el) => {
      if (el.type === 'text') el.content = content.slice(0, 5000);
    }),
  );
}
function onMeasuredHeights(heights: Array<{ id: string; height: number }>) {
  editor.update(
    (d) => {
      for (const h of heights) ops.updateElement(d, h.id, (el) => (el.height = ops.round2(h.height)));
    },
    { record: false },
  );
}

function updateSelected(mutate: (el: DesignElement) => void, key: string) {
  const id = selectedId.value;
  if (!id) return;
  editor.update((d) => ops.updateElement(d, id, mutate), { coalesce: key });
}
/** Raw settings for the form (a blank button text stays blank while typing). */
const openingSettings = computed<Opening>(() => ({
  enabled: doc.value?.opening?.enabled ?? true,
  buttonText: doc.value?.opening?.buttonText ?? DEFAULT_OPENING_BUTTON,
}));

function updateOpening(opening: Opening, key: string) {
  editor.update((d) => (d.opening = { enabled: opening.enabled, buttonText: opening.buttonText }), { coalesce: key });
}

const presentationSettings = computed<Presentation>(() => presentationOf(doc.value ?? {}));
function updatePresentation(p: Presentation, key: string) {
  editor.update(
    (d) => (d.presentation = { mode: p.mode, desktop: p.desktop, menu: p.menu, ...(p.sideMedia ? { sideMedia: p.sideMedia } : {}) }),
    { coalesce: key },
  );
}

function updateSection(mutate: (s: DesignSection) => void, key: string) {
  const id = sectionId.value;
  if (!id) return;
  editor.update(
    (d) => {
      const s = ops.findSection(d, id);
      if (s) mutate(s);
    },
    { coalesce: key },
  );
}

// New fonts picked in the panel must be loaded before the canvas measures text with them.
watch(
  () => (selected.value?.type === 'text' && doc.value ? resolveFont(selected.value.style.fontFamily, doc.value.theme) : null),
  (family) => {
    if (family) void canvasRef.value?.refreshFonts([family]);
  },
);

// Sections
function selectSection(id: string) {
  sectionId.value = id;
  selectedId.value = null;
}
function addSection(kind: SectionKind) {
  let id = '';
  editor.update((d) => (id = ops.addSection(d, kind, sectionId.value ?? undefined)?.id ?? ''));
  if (id) selectSection(id);
}
function duplicateSection(id: string) {
  let copyId = '';
  editor.update((d) => (copyId = ops.duplicateSection(d, id)?.id ?? ''));
  if (copyId) selectSection(copyId);
}
function moveSection(id: string, delta: -1 | 1) {
  editor.update((d) => ops.moveSection(d, id, delta));
}
function removeSection(id: string) {
  editor.update((d) => ops.removeSection(d, id));
}

// Layers
function toggleHidden(id: string) {
  editor.update((d) => ops.updateElement(d, id, (el) => (el.hidden = !el.hidden)));
}
function toggleLocked(id: string) {
  editor.update((d) => ops.updateElement(d, id, (el) => (el.locked = !el.locked)));
}
function moveLayer(id: string, move: ops.LayerMove) {
  editor.update((d) => ops.moveLayer(d, id, move));
}

// ------------------------------------------------------------ keyboard

function onKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (canvasRef.value?.isEditingText()) return;
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (mod && key === 'z') {
    e.preventDefault();
    if (e.shiftKey) editor.redo();
    else editor.undo();
    return;
  }
  if (mod && key === 'y') {
    e.preventDefault();
    editor.redo();
    return;
  }
  if (mod && key === 's') {
    e.preventDefault();
    void editor.flush();
    return;
  }
  const id = selectedId.value;
  if (!id) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    removeSelected();
  } else if (mod && key === 'd') {
    e.preventDefault();
    duplicateSelected();
  } else if (e.key === 'Escape') {
    selectedId.value = null;
  } else if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    editor.update((d) => ops.nudge(d, id, dx, dy), { coalesce: `${id}:nudge` });
  }
}
onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

// ------------------------------------------------------------ preview

/** Opens the preview in a new tab after saving, so it shows what is on screen. */
async function openPreview() {
  // Open synchronously (inside the click) so popup blockers allow it, then navigate after saving.
  const tab = window.open('about:blank', '_blank');
  await editor.flush();
  const url = `/preview/${weddingId}`;
  if (tab) tab.location.href = url;
  else window.location.href = url;
}

// ------------------------------------------------------------ status

const statusText = computed(
  () =>
    ({
      loading: 'Memuat…',
      pending: 'Belum tersimpan',
      saving: 'Menyimpan…',
      saved: 'Tersimpan',
      error: 'Gagal menyimpan',
      conflict: 'Diubah di tempat lain',
    })[editor.status.value],
);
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
const zoomOptions = [
  { value: 'fit', label: 'Pas layar' },
  { value: '0.25', label: '25%' },
  { value: '0.5', label: '50%' },
  { value: '0.75', label: '75%' },
  { value: '1', label: '100%' },
];
</script>

<template>
  <!-- Top bar -->
  <header class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-brand-100 bg-white px-4 py-2 max-lg:gap-x-2 max-lg:px-2">
    <NuxtLink :to="`/dashboard/weddings/${weddingId}/design`" class="text-sm text-brand-500 hover:text-brand-900">
      ← Kembali
    </NuxtLink>
    <h1 class="truncate font-serif text-lg text-brand-900">{{ wedding?.title }}</h1>
    <p class="flex items-center gap-2 text-xs text-brand-700" aria-live="polite">
      <span class="size-2 rounded-full" :class="statusDot" aria-hidden="true" />
      {{ statusText }}
      <button
        v-if="editor.status.value === 'error'"
        type="button"
        class="font-semibold underline"
        @click="editor.retry()"
      >
        coba lagi
      </button>
      <button
        v-if="editor.status.value === 'conflict'"
        type="button"
        class="font-semibold underline"
        @click="editor.reload()"
      >
        muat ulang
      </button>
    </p>
    <div class="ml-auto flex flex-wrap items-center gap-1">
      <button
        type="button"
        class="panel-toggle"
        :aria-pressed="leftOpen"
        aria-controls="editor-left"
        title="Tampilkan/sembunyikan panel kiri"
        @click="togglePanel('left')"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2" /><path d="M7.5 3.5v13" /><path v-if="leftOpen" d="M5 8l-1.2 2L5 12" /><path v-else d="M4 8l1.2 2L4 12" /></svg>
        <span class="max-sm:sr-only">Panel</span>
      </button>
      <UiButton variant="ghost" :disabled="!editor.canUndo.value" title="Urungkan (Ctrl+Z)" @click="editor.undo()">
        Urungkan
      </UiButton>
      <UiButton variant="ghost" :disabled="!editor.canRedo.value" title="Ulangi (Ctrl+Shift+Z)" @click="editor.redo()">
        Ulangi
      </UiButton>
      <UiButton variant="secondary" @click="openPreview">Pratinjau</UiButton>
      <label class="sr-only" for="zoom">Zoom</label>
      <select
        id="zoom"
        :value="String(zoom)"
        class="rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
        @change="zoom = (($event.target as HTMLSelectElement).value === 'fit' ? 'fit' : Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="z in zoomOptions" :key="z.value" :value="z.value">{{ z.label }}</option>
      </select>
      <button
        type="button"
        class="panel-toggle"
        :aria-pressed="rightOpen"
        aria-controls="editor-right"
        title="Tampilkan/sembunyikan properti"
        @click="togglePanel('right')"
      >
        <span class="max-sm:sr-only">Properti</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2" /><path d="M12.5 3.5v13" /><path v-if="rightOpen" d="M15 8l1.2 2L15 12" /><path v-else d="M16 8l-1.2 2L16 12" /></svg>
      </button>
    </div>
  </header>

  <UiAlert v-if="editor.status.value === 'error' && editor.errorMessage.value" tone="error" class="m-2">
    {{ editor.errorMessage.value }}
  </UiAlert>

  <div class="relative flex min-h-0 flex-1">
    <!-- Narrow screens: tapping the canvas beside an open drawer closes it. -->
    <button
      v-if="narrow && (leftOpen || rightOpen)"
      type="button"
      class="absolute inset-0 z-20 bg-brand-900/20"
      aria-label="Tutup panel"
      @click="closeDrawers"
    />

    <!-- Left: add + sections/layers -->
    <aside
      v-show="leftOpen"
      id="editor-left"
      class="flex w-72 shrink-0 flex-col overflow-y-auto border-r border-brand-100 bg-white max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-30 max-lg:w-[min(18rem,85vw)] max-lg:shadow-xl"
    >
      <div class="space-y-2 border-b border-brand-100 p-3">
        <p class="text-xs font-semibold tracking-wide text-brand-500 uppercase">Tambah</p>
        <div class="grid grid-cols-3 gap-1">
          <UiButton variant="secondary" @click="addText('heading')">Judul</UiButton>
          <UiButton variant="secondary" @click="addText('body')">Teks</UiButton>
          <UiButton variant="secondary" @click="addText('script')">Hias</UiButton>
          <UiButton variant="secondary" @click="addShape('rect')">Kotak</UiButton>
          <UiButton variant="secondary" @click="addShape('ellipse')">Bulat</UiButton>
          <UiButton variant="secondary" @click="addShape('line')">Garis</UiButton>
        </div>
        <label class="sr-only" for="add-widget">Tambah widget</label>
        <select
          id="add-widget"
          class="w-full rounded-md border border-brand-300 bg-white px-2 py-2 text-sm font-semibold text-brand-900"
          @change="addWidget(($event.target as HTMLSelectElement).value as (typeof WIDGET_MENU)[number]['kind']); ($event.target as HTMLSelectElement).value = ''"
        >
          <option value="">+ Widget…</option>
          <option v-for="o in WIDGET_MENU" :key="o.kind" :value="o.kind">{{ o.label }}</option>
        </select>
        <UiButton variant="secondary" block @click="imageFormOpen = !imageFormOpen">Gambar dari URL</UiButton>
        <form v-if="imageFormOpen" class="space-y-1" @submit.prevent="addImage">
          <input
            v-model="newImageUrl"
            type="url"
            placeholder="https://…"
            aria-label="Alamat gambar"
            class="w-full rounded-md border border-brand-100 px-2 py-1.5 text-sm"
          />
          <p v-if="newImageError" class="text-xs text-rose-600">{{ newImageError }}</p>
          <UiButton type="submit" block :disabled="!newImageUrl || !!newImageError">Tambahkan</UiButton>
        </form>
      </div>

      <div class="flex border-b border-brand-100" role="tablist">
        <button
          v-for="tab in [{ key: 'layers', label: 'Layer' }, { key: 'sections', label: 'Section' }, { key: 'media', label: 'Media' }, { key: 'ornaments', label: 'Ornamen' }] as const"
          :key="tab.key"
          type="button"
          role="tab"
          :aria-selected="leftTab === tab.key"
          class="flex-1 border-b-2 px-3 py-2 text-sm"
          :class="leftTab === tab.key ? 'border-brand-700 font-semibold text-brand-900' : 'border-transparent text-brand-500'"
          @click="leftTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="p-3">
        <EditorLayersPanel
          v-if="leftTab === 'layers'"
          :elements="section?.elements ?? []"
          :selected-id="selectedId"
          @select="(id) => (selectedId = id)"
          @toggle-hidden="toggleHidden"
          @toggle-locked="toggleLocked"
          @move="moveLayer"
        />
        <EditorMediaPanel
          v-else-if="leftTab === 'media'"
          :assets="media.assets.value"
          :usage="media.usage.value"
          :uploads="media.uploads.value"
          :load-error="media.loadError.value"
          :hint="mediaHint"
          @upload="uploadMedia"
          @pick="pickMedia"
          @remove="removeMedia"
        />
        <EditorOrnamentPanel
          v-else-if="leftTab === 'ornaments'"
          :theme="doc?.theme ?? null"
          :hint="ornamentHint"
          @pick="pickOrnament"
        />
        <EditorSectionsPanel
          v-else
          :sections="doc?.sections ?? []"
          :active-id="sectionId"
          @select="selectSection"
          @add="addSection"
          @duplicate="duplicateSection"
          @move="moveSection"
          @remove="removeSection"
        />
      </div>
    </aside>

    <!-- Canvas -->
    <main class="min-w-0 flex-1 bg-brand-100/40">
      <p v-if="editor.status.value === 'loading'" class="p-6 text-sm text-brand-500">Memuat desain…</p>
      <EditorCanvas
        v-else
        ref="canvasRef"
        v-model:selected-id="selectedId"
        :document="doc"
        :version="editor.version.value"
        :section-id="sectionId"
        :zoom="zoom"
        :placeholder-data="placeholderData"
        :assets="media.urlMap.value"
        @transform="onTransform"
        @text-edit="onTextEdit"
        @measured-heights="onMeasuredHeights"
      />
    </main>

    <!-- Properties -->
    <aside
      v-show="rightOpen"
      id="editor-right"
      class="w-80 shrink-0 overflow-y-auto border-l border-brand-100 bg-white p-4 max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:w-[min(20rem,88vw)] max-lg:shadow-xl"
    >
      <EditorPropertiesPanel
        v-if="doc && section"
        :theme="doc.theme"
        :element="selected"
        :section="section"
        :assets="media.assets.value"
        :opening="openingSettings"
        :presentation="presentationSettings"
        @update-opening="updateOpening"
        @update-presentation="updatePresentation"
        @update-element="updateSelected"
        @update-section="updateSection"
        @remove="removeSelected"
        @duplicate="duplicateSelected"
      />
    </aside>
  </div>
</template>

<style scoped>
.panel-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border-radius: 0.375rem;
  padding: 0.375rem 0.5rem;
  font-size: 0.875rem;
  color: var(--color-brand-700);
}
.panel-toggle:hover,
.panel-toggle[aria-pressed='true'] {
  background: var(--color-brand-100);
  color: var(--color-brand-900);
}
.panel-toggle svg {
  width: 1.25rem;
  height: 1.25rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
