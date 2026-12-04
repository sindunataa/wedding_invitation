<script setup lang="ts">
import {
  ANIMATION_TYPES,
  type ColorValue,
  type DesignElement,
  type DesignSection,
  type FontValue,
  type Opening,
  type Presentation,
  SECTION_KINDS,
  type SectionKind,
  type Theme,
} from '@wedding/design-schema';
import { type AssetDto, PLACEHOLDER_OPTIONS } from '@wedding/types';

const props = defineProps<{
  theme: Theme;
  element: DesignElement | null;
  section: DesignSection;
  /** Uploaded files (names and thumbnails for widgets). */
  assets: AssetDto[];
  /** Opening screen settings (edited on the cover section). */
  opening?: Opening;
  /** Scroll/slides and desktop layout (edited on the cover section). */
  presentation?: Presentation;
}>();
const emit = defineEmits<{
  /** `key` groups quick successive edits into one undo step. */
  updateElement: [mutate: (el: DesignElement) => void, key: string];
  updateSection: [mutate: (section: DesignSection) => void, key: string];
  remove: [];
  duplicate: [];
  updateOpening: [opening: Opening, key: string];
  updatePresentation: [presentation: Presentation, key: string];
}>();

function setPresentation(key: string, patch: Partial<Presentation>) {
  if (props.presentation) emit('updatePresentation', { ...props.presentation, ...patch }, `presentation:${key}`);
}

const imageAssets = computed(() => props.assets.filter((a) => a.kind === 'image'));
const videoAssets = computed(() => props.assets.filter((a) => a.kind === 'video'));
const mediaAssets = computed(() => props.assets.filter((a) => a.kind === 'image' || a.kind === 'video'));
const assetSelect = 'w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm';
/** "" → undefined, so clearing a select removes the reference. */
const asRef = (value: string) => (value ? (value as `asset:${string}`) : undefined);

function setOpening(key: string, patch: Partial<Opening>) {
  if (props.opening) emit('updateOpening', { ...props.opening, ...patch }, `opening:${key}`);
}

const el = computed(() => props.element);

function set(key: string, mutate: (el: DesignElement) => void) {
  if (el.value) emit('updateElement', mutate, `${el.value.id}:${key}`);
}
function setSection(key: string, mutate: (s: DesignSection) => void) {
  emit('updateSection', mutate, `${props.section.id}:${key}`);
}

const ANIMATION_LABELS: Record<(typeof ANIMATION_TYPES)[number], string> = {
  none: 'Tanpa animasi',
  fade: 'Muncul perlahan',
  'slide-up': 'Geser dari bawah',
  'slide-down': 'Geser dari atas',
  'slide-left': 'Geser dari kanan',
  'slide-right': 'Geser dari kiri',
  'zoom-in': 'Membesar',
  'zoom-out': 'Mengecil',
  rotate: 'Berputar',
  'blur-in': 'Fokus dari blur',
  'wipe-up': 'Tirai dari bawah',
  letters: 'Huruf satu per satu (teks)',
  marquee: 'Teks berjalan terus (teks)',
};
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
const WEIGHTS = [300, 400, 500, 600, 700, 800];
const ALIGNS = [
  { value: 'left', label: 'Kiri' },
  { value: 'center', label: 'Tengah' },
  { value: 'right', label: 'Kanan' },
  { value: 'justify', label: 'Rata' },
] as const;

const contentRef = ref<HTMLTextAreaElement | null>(null);
function insertPlaceholder(path: string) {
  const current = el.value;
  if (!path || current?.type !== 'text') return;
  const token = `{{${path}}}`;
  const area = contentRef.value;
  const start = area?.selectionStart ?? current.content.length;
  const end = area?.selectionEnd ?? start;
  const next = current.content.slice(0, start) + token + current.content.slice(end);
  set('content', (e) => {
    if (e.type === 'text') e.content = next.slice(0, 5000);
  });
}

const imageUrl = ref('');
watch(
  () => (el.value?.type === 'image' ? el.value.src : ''),
  // Only https addresses are typed here; photos and ornaments are picked in their tabs.
  (src) => (imageUrl.value = src.startsWith('https://') ? src : ''),
  { immediate: true },
);
const imageUrlError = computed(() =>
  imageUrl.value && !/^https:\/\/\S+$/.test(imageUrl.value) ? 'Harus alamat https://' : '',
);
function applyImageUrl() {
  if (imageUrlError.value || !imageUrl.value) return;
  set('src', (e) => {
    if (e.type === 'image') e.src = imageUrl.value as typeof e.src;
  });
}
</script>

<template>
  <!-- Element -->
  <div v-if="el" class="space-y-5">
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-sm font-semibold text-brand-900">
        {{
          el.type === 'text'
            ? 'Teks'
            : el.type === 'image'
              ? 'Gambar'
              : el.type === 'widget'
                ? WIDGET_LABELS[el.widget.kind]
                : { rect: 'Kotak', ellipse: 'Lingkaran', line: 'Garis' }[el.shape]
        }}
      </h2>
      <div class="flex gap-1">
        <UiButton variant="ghost" @click="emit('duplicate')">Duplikat</UiButton>
        <UiButton variant="ghost" @click="emit('remove')">Hapus</UiButton>
      </div>
    </div>

    <!-- Text -->
    <section v-if="el.type === 'text'" class="space-y-3">
      <div class="space-y-1">
        <label for="prop-content" class="block text-xs font-medium text-brand-700">Isi teks</label>
        <textarea
          id="prop-content"
          ref="contentRef"
          :value="el.content"
          rows="3"
          maxlength="5000"
          class="w-full rounded-md border border-brand-100 px-2 py-1.5 text-sm outline-none focus:border-brand-500"
          @input="set('content', (e) => { if (e.type === 'text') e.content = ($event.target as HTMLTextAreaElement).value })"
        />
        <select
          class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-xs text-brand-700"
          aria-label="Sisipkan data undangan"
          @change="insertPlaceholder(($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''"
        >
          <option value="">+ Sisipkan data undangan…</option>
          <option v-for="o in PLACEHOLDER_OPTIONS" :key="o.path" :value="o.path">{{ o.label }}</option>
        </select>
        <p class="text-xs text-brand-500">Klik dua kali teks di kanvas untuk mengetik langsung.</p>
      </div>
      <EditorFontField
        label="Font"
        :model-value="el.style.fontFamily"
        :theme="theme"
        @update:model-value="(v: FontValue) => set('font', (e) => { if (e.type === 'text') e.style.fontFamily = v })"
      />
      <div class="grid grid-cols-2 gap-2">
        <EditorNumberField
          label="Ukuran"
          :model-value="el.style.fontSize"
          :min="1"
          :max="1000"
          @update:model-value="(v) => set('fontSize', (e) => { if (e.type === 'text') e.style.fontSize = v })"
        />
        <div class="space-y-1">
          <label for="prop-weight" class="block text-xs font-medium text-brand-700">Tebal</label>
          <select
            id="prop-weight"
            :value="el.style.fontWeight"
            class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
            @change="set('weight', (e) => { if (e.type === 'text') e.style.fontWeight = Number(($event.target as HTMLSelectElement).value) })"
          >
            <option v-for="w in WEIGHTS" :key="w" :value="w">{{ w }}</option>
          </select>
        </div>
      </div>
      <EditorColorField
        label="Warna teks"
        :model-value="el.style.color"
        :theme="theme"
        @update:model-value="(v) => set('color', (e) => { if (e.type === 'text' && v) e.style.color = v })"
      />
      <div class="space-y-1">
        <span class="block text-xs font-medium text-brand-700">Perataan</span>
        <div class="grid grid-cols-4 gap-1" role="group" aria-label="Perataan teks">
          <button
            v-for="a in ALIGNS"
            :key="a.value"
            type="button"
            class="rounded-md border px-1 py-1 text-xs"
            :class="el.style.textAlign === a.value ? 'border-brand-700 bg-brand-100 font-semibold' : 'border-brand-100 bg-white'"
            :aria-pressed="el.style.textAlign === a.value"
            @click="set('align', (e) => { if (e.type === 'text') e.style.textAlign = a.value })"
          >
            {{ a.label }}
          </button>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <EditorNumberField
          label="Jarak baris"
          :model-value="el.style.lineHeight"
          :min="0.5"
          :max="5"
          :step="0.1"
          @update:model-value="(v) => set('lineHeight', (e) => { if (e.type === 'text') e.style.lineHeight = v })"
        />
        <EditorNumberField
          label="Jarak huruf"
          :model-value="el.style.letterSpacing"
          :min="-100"
          :max="100"
          @update:model-value="(v) => set('letterSpacing', (e) => { if (e.type === 'text') e.style.letterSpacing = v })"
        />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="flex items-center gap-2 text-sm text-brand-900">
          <input
            type="checkbox"
            :checked="el.style.fontStyle === 'italic'"
            @change="set('italic', (e) => { if (e.type === 'text') e.style.fontStyle = ($event.target as HTMLInputElement).checked ? 'italic' : 'normal' })"
          />
          Miring
        </label>
        <select
          :value="el.style.textTransform"
          aria-label="Huruf besar/kecil"
          class="rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
          @change="set('transform', (e) => { if (e.type === 'text') e.style.textTransform = ($event.target as HTMLSelectElement).value as 'none' })"
        >
          <option value="none">Apa adanya</option>
          <option value="uppercase">HURUF BESAR</option>
          <option value="lowercase">huruf kecil</option>
          <option value="capitalize">Awal Kata Besar</option>
        </select>
      </div>
    </section>

    <!-- Shape -->
    <section v-else-if="el.type === 'shape'" class="space-y-3">
      <template v-if="el.shape === 'line'">
        <EditorColorField
          label="Warna garis"
          :model-value="el.stroke?.color ?? '$text'"
          :theme="theme"
          @update:model-value="(v) => set('stroke', (e) => { if (e.type === 'shape' && v) e.stroke = { color: v, width: e.stroke?.width ?? 2, style: e.stroke?.style ?? 'solid' } })"
        />
        <EditorNumberField
          label="Tebal garis"
          :model-value="el.stroke?.width ?? 2"
          :min="1"
          :max="200"
          @update:model-value="(v) => set('strokeWidth', (e) => { if (e.type === 'shape') { e.stroke = { color: e.stroke?.color ?? '$text', width: v, style: e.stroke?.style ?? 'solid' }; e.height = v } })"
        />
      </template>
      <template v-else>
        <EditorColorField
          label="Isi"
          :model-value="el.fill"
          :theme="theme"
          allow-none
          @update:model-value="(v: ColorValue | undefined) => set('fill', (e) => { if (e.type === 'shape') e.fill = v })"
        />
        <EditorColorField
          label="Garis tepi"
          :model-value="el.stroke?.color"
          :theme="theme"
          allow-none
          @update:model-value="(v) => set('stroke', (e) => { if (e.type === 'shape') e.stroke = v ? { color: v, width: e.stroke?.width ?? 2, style: e.stroke?.style ?? 'solid' } : undefined })"
        />
        <div v-if="el.stroke" class="grid grid-cols-2 gap-2">
          <EditorNumberField
            label="Tebal tepi"
            :model-value="el.stroke.width"
            :min="0"
            :max="200"
            @update:model-value="(v) => set('strokeWidth', (e) => { if (e.type === 'shape' && e.stroke) e.stroke.width = v })"
          />
          <div class="space-y-1">
            <label for="prop-stroke-style" class="block text-xs font-medium text-brand-700">Gaya tepi</label>
            <select
              id="prop-stroke-style"
              :value="el.stroke.style"
              class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
              @change="set('strokeStyle', (e) => { if (e.type === 'shape' && e.stroke) e.stroke.style = ($event.target as HTMLSelectElement).value as 'solid' })"
            >
              <option value="solid">Penuh</option>
              <option value="dashed">Putus-putus</option>
              <option value="dotted">Titik-titik</option>
            </select>
          </div>
        </div>
        <EditorNumberField
          v-if="el.shape === 'rect'"
          label="Sudut membulat"
          :model-value="el.borderRadius"
          :min="0"
          :max="2000"
          @update:model-value="(v) => set('radius', (e) => { if (e.type === 'shape') e.borderRadius = v })"
        />
      </template>
    </section>

    <!-- Widget -->
    <EditorWidgetProperties
      v-else-if="el.type === 'widget'"
      :el="el"
      :theme="theme"
      :assets="assets"
      @update="(mutate, key) => set(key, (e) => { if (e.type === 'widget') mutate(e) })"
    />

    <!-- Image -->
    <section v-else class="space-y-3">
      <div class="space-y-1">
        <label for="prop-image-url" class="block text-xs font-medium text-brand-700">Alamat gambar (https)</label>
        <div class="flex gap-1">
          <input
            id="prop-image-url"
            v-model="imageUrl"
            type="url"
            class="min-w-0 flex-1 rounded-md border border-brand-100 px-2 py-1.5 text-sm"
            @keydown.enter.prevent="applyImageUrl"
          />
          <UiButton variant="secondary" :disabled="!!imageUrlError" @click="applyImageUrl">Pakai</UiButton>
        </div>
        <p v-if="imageUrlError" class="text-xs text-rose-600">{{ imageUrlError }}</p>
        <p v-else class="text-xs text-brand-500">
          <template v-if="el.src.startsWith('ornament:')">
            Ornamen bawaan; warnanya mengikuti tema. Ganti lewat tab Ornamen, atau pilih foto di tab Media
            (gambar ini tetap terpilih).
          </template>
          <template v-else>
            {{ el.src.startsWith('asset:') ? 'Foto dari Media.' : '' }} Untuk mengganti, pilih foto di tab Media
            (gambar ini tetap terpilih) atau tempel alamat https.
          </template>
        </p>
      </div>
      <UiTextField
        :model-value="el.alt"
        label="Keterangan gambar"
        @update:model-value="(v) => set('alt', (e) => { if (e.type === 'image') e.alt = v.slice(0, 300) })"
      />
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label for="prop-fit" class="block text-xs font-medium text-brand-700">Penyesuaian</label>
          <select
            id="prop-fit"
            :value="el.fit"
            class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
            @change="set('fit', (e) => { if (e.type === 'image') e.fit = ($event.target as HTMLSelectElement).value as 'cover' })"
          >
            <option value="cover">Penuhi bingkai</option>
            <option value="contain">Muat utuh</option>
            <option value="fill">Regangkan</option>
          </select>
        </div>
        <EditorNumberField
          label="Sudut membulat"
          :model-value="el.borderRadius"
          :min="0"
          :max="2000"
          @update:model-value="(v) => set('radius', (e) => { if (e.type === 'image') e.borderRadius = v })"
        />
      </div>
    </section>

    <!-- Position & look (all elements) -->
    <section class="space-y-3 border-t border-brand-100 pt-4">
      <h3 class="text-xs font-semibold tracking-wide text-brand-500 uppercase">Posisi</h3>
      <div class="grid grid-cols-2 gap-2">
        <EditorNumberField label="X" :model-value="el.x" @update:model-value="(v) => set('x', (e) => (e.x = v))" />
        <EditorNumberField label="Y" :model-value="el.y" @update:model-value="(v) => set('y', (e) => (e.y = v))" />
        <EditorNumberField
          label="Lebar"
          :model-value="el.width"
          :min="1"
          @update:model-value="(v) => set('width', (e) => (e.width = v))"
        />
        <EditorNumberField
          v-if="el.type !== 'text'"
          label="Tinggi"
          :model-value="el.height"
          :min="1"
          @update:model-value="(v) => set('height', (e) => (e.height = v))"
        />
        <EditorNumberField
          label="Putar"
          :model-value="el.rotation"
          :min="-360"
          :max="360"
          suffix="°"
          @update:model-value="(v) => set('rotation', (e) => (e.rotation = v))"
        />
        <EditorNumberField
          label="Transparansi"
          :model-value="Math.round(el.opacity * 100)"
          :min="0"
          :max="100"
          suffix="%"
          @update:model-value="(v) => set('opacity', (e) => (e.opacity = v / 100))"
        />
      </div>
    </section>

    <section class="space-y-3 border-t border-brand-100 pt-4">
      <h3 class="text-xs font-semibold tracking-wide text-brand-500 uppercase">Animasi</h3>
      <select
        :value="el.animation?.type ?? 'none'"
        aria-label="Jenis animasi"
        class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
        @change="
          set('animation', (e) => {
            const type = ($event.target as HTMLSelectElement).value as (typeof ANIMATION_TYPES)[number];
            e.animation = type === 'none' ? undefined : { type, duration: e.animation?.duration ?? 800, delay: e.animation?.delay ?? 0, easing: e.animation?.easing ?? 'ease-out' };
          })
        "
      >
        <option v-for="t in ANIMATION_TYPES" :key="t" :value="t">{{ ANIMATION_LABELS[t] }}</option>
      </select>
      <div v-if="el.animation" class="grid grid-cols-2 gap-2">
        <EditorNumberField
          label="Durasi"
          :model-value="el.animation.duration"
          :min="0"
          :max="10000"
          :step="100"
          suffix="ms"
          @update:model-value="(v) => set('animDuration', (e) => { if (e.animation) e.animation.duration = Math.round(v) })"
        />
        <EditorNumberField
          label="Jeda"
          :model-value="el.animation.delay"
          :min="0"
          :max="10000"
          :step="100"
          suffix="ms"
          @update:model-value="(v) => set('animDelay', (e) => { if (e.animation) e.animation.delay = Math.round(v) })"
        />
      </div>
      <EditorNumberField
        label="Parallax (-1 sampai 1)"
        :model-value="el.parallax ?? 0"
        :min="-1"
        :max="1"
        :step="0.05"
        @update:model-value="(v) => set('parallax', (e) => (e.parallax = v === 0 ? undefined : Math.round(v * 100) / 100))"
      />
      <p class="text-xs text-brand-500">
        Animasi dan parallax diputar di halaman undangan, tidak di kanvas. Parallax positif bergerak lebih
        lambat dari halaman, negatif lebih cepat.
      </p>
      <label class="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          class="mt-1"
          :checked="!!el.bleed"
          @change="set('bleed', (e) => (e.bleed = ($event.target as HTMLInputElement).checked || undefined))"
        />
        <span>
          Melebar ke tepi layar
          <span class="block text-xs text-brand-500">Hanya di laptop/PC dengan tampilan "Layar penuh", misalnya foto latar atau teks berjalan.</span>
        </span>
      </label>
    </section>
  </div>

  <!-- Section (nothing selected) -->
  <div v-else class="space-y-4">
    <h2 class="text-sm font-semibold text-brand-900">Section</h2>
    <UiTextField
      :model-value="section.name ?? ''"
      label="Nama section"
      :placeholder="SECTION_LABELS[section.kind]"
      @update:model-value="(v) => setSection('name', (s) => (s.name = v.trim() ? v.slice(0, 100) : undefined))"
    />
    <div class="space-y-1">
      <label for="prop-section-kind" class="block text-xs font-medium text-brand-700">Jenis</label>
      <select
        id="prop-section-kind"
        :value="section.kind"
        class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
        @change="setSection('kind', (s) => (s.kind = ($event.target as HTMLSelectElement).value as SectionKind))"
      >
        <option v-for="k in SECTION_KINDS" :key="k" :value="k">{{ SECTION_LABELS[k] }}</option>
      </select>
    </div>
    <EditorNumberField
      label="Tinggi section"
      :model-value="section.height"
      :min="100"
      :max="20000"
      :step="10"
      @update:model-value="(v) => setSection('height', (s) => (s.height = v))"
    />
    <EditorColorField
      label="Warna latar"
      :model-value="section.background.color"
      :theme="theme"
      allow-none
      @update:model-value="(v) => setSection('background', (s) => (s.background.color = v))"
    />
    <div class="space-y-2 rounded-lg border border-brand-100 p-3">
      <h3 class="text-sm font-semibold text-brand-900">Latar foto / video</h3>
      <div class="space-y-1">
        <label for="prop-bg-image" class="block text-xs font-medium text-brand-700">Foto latar</label>
        <select
          id="prop-bg-image"
          :value="section.background.image ?? ''"
          :class="assetSelect"
          @change="setSection('bg-image', (s) => (s.background.image = asRef(($event.target as HTMLSelectElement).value)))"
        >
          <option value="">Tanpa foto</option>
          <option v-for="a in imageAssets" :key="a.id" :value="a.ref">{{ a.originalName }}</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="prop-bg-video" class="block text-xs font-medium text-brand-700">Video latar</label>
        <select
          id="prop-bg-video"
          :value="section.background.video ?? ''"
          :class="assetSelect"
          @change="setSection('bg-video', (s) => (s.background.video = asRef(($event.target as HTMLSelectElement).value)))"
        >
          <option value="">Tanpa video</option>
          <option v-for="a in videoAssets" :key="a.id" :value="a.ref">{{ a.originalName }}</option>
        </select>
        <p class="text-xs text-brand-500">
          Unggah video di tab Media (MP4/MOV/WebM, maks. 40 MB; 720p cukup). Video diputar tanpa suara dan berulang;
          foto latar tampil sampai video siap. Di kanvas editor hanya foto/warna yang terlihat; video tampil di pratinjau.
        </p>
      </div>
      <label class="flex items-center gap-2 text-sm text-brand-900">
        <input
          type="checkbox"
          :checked="!!section.background.overlay"
          @change="setSection('bg-overlay', (s) => (s.background.overlay = ($event.target as HTMLInputElement).checked ? { color: '#000000', opacity: 0.4 } : undefined))"
        />
        Lapisan gelap agar teks terbaca
      </label>
      <template v-if="section.background.overlay">
        <EditorColorField
          label="Warna lapisan"
          :model-value="section.background.overlay.color"
          :theme="theme"
          @update:model-value="(v) => v && setSection('bg-overlay-color', (s) => { if (s.background.overlay) s.background.overlay.color = v })"
        />
        <EditorNumberField
          label="Kepekatan lapisan"
          suffix="%"
          :model-value="Math.round(section.background.overlay.opacity * 100)"
          :min="0"
          :max="100"
          :step="5"
          @update:model-value="(v) => setSection('bg-overlay-opacity', (s) => { if (s.background.overlay) s.background.overlay.opacity = Math.min(1, Math.max(0, v / 100)) })"
        />
      </template>
    </div>
    <label class="flex items-center gap-2 text-sm text-brand-900">
      <input
        type="checkbox"
        :checked="section.hidden"
        @change="setSection('hidden', (s) => (s.hidden = ($event.target as HTMLInputElement).checked))"
      />
      Sembunyikan section ini di undangan
    </label>
    <div v-if="section.kind === 'cover' && opening" class="space-y-2 rounded-lg border border-brand-100 p-3">
      <h3 class="text-sm font-semibold text-brand-900">Layar pembuka</h3>
      <label class="flex items-center gap-2 text-sm text-brand-900">
        <input
          type="checkbox"
          :checked="opening.enabled"
          @change="setOpening('enabled', { enabled: ($event.target as HTMLInputElement).checked })"
        />
        Tampilkan tombol buka undangan
      </label>
      <UiTextField
        v-if="opening.enabled"
        :model-value="opening.buttonText"
        label="Teks tombol"
        @update:model-value="(v) => setOpening('buttonText', { buttonText: v.slice(0, 40) })"
      />
      <p class="text-xs text-brand-500">
        Tamu melihat sampul ini dulu dengan ornamen bergerak; setelah tombol diklik, ornamen terbang dan undangan
        terbuka dengan efek zoom (musik ikut mulai).
      </p>
    </div>
    <div v-if="section.kind === 'cover' && presentation" class="space-y-2 rounded-lg border border-brand-100 p-3">
      <h3 class="text-sm font-semibold text-brand-900">Tampilan undangan</h3>
      <fieldset class="space-y-1">
        <legend class="text-xs font-medium text-brand-700">Cara tamu berpindah section</legend>
        <label class="flex items-center gap-2 text-sm"><input type="radio" name="pres-mode" :checked="presentation.mode === 'scroll'" @change="setPresentation('mode', { mode: 'scroll' })" /> Scroll biasa</label>
        <label class="flex items-center gap-2 text-sm"><input type="radio" name="pres-mode" :checked="presentation.mode === 'slides'" @change="setPresentation('mode', { mode: 'slides' })" /> Slide: satu section satu layar</label>
        <label class="flex items-center gap-2 text-sm"><input type="radio" name="pres-mode" :checked="presentation.mode === 'horizontal'" @change="setPresentation('mode', { mode: 'horizontal' })" /> Geser ke samping: scroll ke bawah, section bergeser dari kanan</label>
      </fieldset>
      <fieldset class="space-y-1">
        <legend class="text-xs font-medium text-brand-700">Di layar lebar (laptop/PC)</legend>
        <label class="flex items-center gap-2 text-sm"><input type="radio" name="pres-desktop" :checked="presentation.desktop === 'center'" @change="setPresentation('desktop', { desktop: 'center' })" /> Undangan di tengah</label>
        <label class="flex items-center gap-2 text-sm"><input type="radio" name="pres-desktop" :checked="presentation.desktop === 'split'" @change="setPresentation('desktop', { desktop: 'split' })" /> Terbelah: foto/video besar di kiri</label>
        <label class="flex items-center gap-2 text-sm"><input type="radio" name="pres-desktop" :checked="presentation.desktop === 'full'" @change="setPresentation('desktop', { desktop: 'full' })" /> Layar penuh: latar selebar layar</label>
      </fieldset>
      <div v-if="presentation.desktop === 'split'" class="space-y-1">
        <label for="prop-side-media" class="block text-xs font-medium text-brand-700">Foto/video panel kiri</label>
        <select
          id="prop-side-media"
          :value="presentation.sideMedia ?? ''"
          :class="assetSelect"
          @change="setPresentation('side', { sideMedia: asRef(($event.target as HTMLSelectElement).value) })"
        >
          <option value="">Sama dengan latar sampul</option>
          <option v-for="a in mediaAssets" :key="a.id" :value="a.ref">{{ a.kind === 'video' ? '▶ ' : '' }}{{ a.originalName }}</option>
        </select>
      </div>
      <label class="flex items-center gap-2 text-sm">
        <input type="checkbox" :checked="presentation.menu" @change="setPresentation('menu', { menu: ($event.target as HTMLInputElement).checked })" />
        Menu navigasi (lompat ke section)
      </label>
    </div>
    <p class="text-xs text-brand-500">Klik elemen di kanvas atau di daftar layer untuk mengubahnya.</p>
  </div>
</template>
