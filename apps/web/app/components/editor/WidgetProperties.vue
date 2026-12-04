<script setup lang="ts">
import type { ColorValue, FontValue, GalleryLayout, Theme, WidgetElement } from '@wedding/design-schema';
import { type AssetDto, streamPlatform, videoEmbed, whatsappNumber } from '@wedding/types';

/** Settings of one widget. Every change goes through `update` (with a key for undo grouping). */
const props = defineProps<{ el: WidgetElement; theme: Theme; assets: AssetDto[] }>();
const emit = defineEmits<{ update: [mutate: (el: WidgetElement) => void, key: string] }>();

const w = computed(() => props.el.widget);
// Typed views of the newer widgets (narrowing in long template blocks is unreliable in vue-tsc).
const stream = computed(() => (w.value.kind === 'stream' ? w.value : null));
const video = computed(() => (w.value.kind === 'video' ? w.value : null));
const dress = computed(() => (w.value.kind === 'dresscode' ? w.value : null));
const gallery = computed(() => (w.value.kind === 'gallery' ? w.value : null));
const galleryHint = computed(() => GALLERY_OPTIONS.find((o) => o.value === gallery.value?.layout)?.hint);
const isHttps = (v: string) => /^https:\/\/\S+$/.test(v);
const set = (key: string, mutate: (el: WidgetElement) => void) => emit('update', mutate, `widget:${key}`);
const byRef = computed(() => new Map(props.assets.map((a) => [a.ref as string, a])));

function move<T>(list: T[], index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target]!, list[index]!];
}

const GALLERY_OPTIONS: Array<{ value: GalleryLayout; label: string; hint: string }> = [
  { value: 'grid', label: 'Grid kotak', hint: 'Foto persegi berjajar dalam kolom.' },
  { value: 'slide', label: 'Satu per satu (slide)', hint: 'Satu foto memenuhi kotak; tamu menggeser atau menekan panah.' },
  { value: 'carousel', label: 'Deret geser', hint: 'Foto berderet ke samping, foto berikutnya mengintip di tepi.' },
  { value: 'bento', label: 'Bento besar-kecil', hint: 'Satu foto besar di antara foto kecil, bergantian kiri dan kanan.' },
  { value: 'mosaic', label: 'Mozaik editorial', hint: 'Petak foto potret tiga kolom, sebagian melebar dua petak.' },
  { value: 'stagger', label: 'Zig-zag dua kolom', hint: 'Dua kolom foto potret, kolom kanan lebih turun.' },
  { value: 'stack', label: 'Tumpuk 3D', hint: 'Kartu foto bertumpuk miring; ketuk kartu atas/bawah untuk berpindah.' },
  { value: 'film', label: 'Arsip film bernomor', hint: 'Cetakan foto dua kolom tak beraturan, bernomor 01 /, sebagian berbingkai kertas.' },
];

const input = 'w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-500';
const label = 'block text-xs font-medium text-brand-700';
</script>

<template>
  <section class="space-y-4">
    <!-- countdown / map / stream: which event -->
    <div v-if="w.kind === 'countdown' || w.kind === 'map' || w.kind === 'stream'" class="space-y-1">
      <label :class="label" for="w-event">Acara</label>
      <select
        id="w-event"
        :value="w.event"
        :class="input"
        @change="set('event', (e) => { if (e.widget.kind === 'countdown' || e.widget.kind === 'map' || e.widget.kind === 'stream') e.widget.event = ($event.target as HTMLSelectElement).value })"
      >
        <option v-for="o in WIDGET_EVENT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
      <p class="text-xs text-brand-500">Tanggal, jam, dan tempat diambil dari menu Acara.</p>
    </div>
    <UiTextField
      v-if="w.kind === 'countdown'"
      :model-value="w.finishedText"
      label="Teks saat acara tiba"
      @update:model-value="(v) => set('finished', (e) => { if (e.widget.kind === 'countdown') e.widget.finishedText = v.slice(0, 120) })"
    />
    <template v-if="w.kind === 'countdown'">
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.calendarButton !== false" @change="set('calendar', (e) => { if (e.widget.kind === 'countdown') e.widget.calendarButton = ($event.target as HTMLInputElement).checked })" /> Tombol "Tambah ke Kalender"</label>
      <UiTextField
        v-if="w.calendarButton !== false"
        :model-value="w.calendarText ?? 'Tambah ke Kalender'"
        label="Teks tombol kalender"
        @update:model-value="(v) => set('calendarText', (e) => { if (e.widget.kind === 'countdown') e.widget.calendarText = v.slice(0, 40) })"
      />
      <p v-if="w.calendarButton !== false" class="text-xs text-brand-500">Membuka Google Calendar berisi nama acara, jam, tempat, dan link undangan.</p>
    </template>
    <UiTextField
      v-if="w.kind === 'map'"
      :model-value="w.buttonText"
      label="Teks tombol"
      @update:model-value="(v) => set('button', (e) => { if (e.widget.kind === 'map') e.widget.buttonText = v.slice(0, 40) })"
    />

    <!-- gallery -->
    <template v-if="w.kind === 'gallery'">
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label :class="label" for="w-layout">Tata letak</label>
          <select
            id="w-layout"
            :value="w.layout"
            :class="input"
            @change="set('layout', (e) => { if (e.widget.kind === 'gallery') e.widget.layout = ($event.target as HTMLSelectElement).value as GalleryLayout })"
          >
            <option v-for="o in GALLERY_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </div>
        <EditorNumberField
          v-if="w.layout === 'grid'"
          label="Kolom"
          :model-value="w.columns"
          :min="1"
          :max="4"
          @update:model-value="(v) => set('columns', (e) => { if (e.widget.kind === 'gallery') e.widget.columns = Math.round(v) })"
        />
        <EditorNumberField label="Jarak" :model-value="w.gap" :min="0" :max="100" @update:model-value="(v) => set('gap', (e) => { if (e.widget.kind === 'gallery') e.widget.gap = v })" />
        <EditorNumberField label="Sudut" :model-value="w.radius" :min="0" :max="200" @update:model-value="(v) => set('radius', (e) => { if (e.widget.kind === 'gallery') e.widget.radius = v })" />
      </div>
      <p class="text-xs text-brand-500">{{ galleryHint }}</p>
      <label v-if="gallery?.layout === 'slide' || gallery?.layout === 'stack'" class="flex items-center gap-2 text-sm">
        <input type="checkbox" :checked="gallery.autoplay" @change="set('autoplay', (e) => { if (e.widget.kind === 'gallery') e.widget.autoplay = ($event.target as HTMLInputElement).checked })" />
        Ganti foto otomatis (tiap 4 detik)
      </label>
      <div class="space-y-1">
        <p :class="label">Foto ({{ w.images.length }}/60)</p>
        <p class="text-xs text-brand-500">Klik foto di tab Media untuk menambahkannya ke galeri ini.</p>
        <ul class="grid grid-cols-4 gap-1">
          <li v-for="(ref, i) in w.images" :key="ref + i" class="group relative">
            <img v-if="byRef.get(ref)?.thumbUrl" :src="byRef.get(ref)!.thumbUrl!" alt="" class="aspect-square w-full rounded object-cover" />
            <div v-else class="flex aspect-square items-center justify-center rounded bg-brand-50 text-xs text-brand-500">?</div>
            <div class="absolute inset-x-0 bottom-0 flex justify-between opacity-0 group-hover:opacity-100">
              <button type="button" class="rounded bg-white/90 px-1 text-xs" aria-label="Geser ke kiri" @click="set('images', (e) => { if (e.widget.kind === 'gallery') move(e.widget.images, i, -1) })">‹</button>
              <button type="button" class="rounded bg-white/90 px-1 text-xs text-rose-600" aria-label="Keluarkan dari galeri" @click="set('images', (e) => { if (e.widget.kind === 'gallery') e.widget.images.splice(i, 1) })">✕</button>
              <button type="button" class="rounded bg-white/90 px-1 text-xs" aria-label="Geser ke kanan" @click="set('images', (e) => { if (e.widget.kind === 'gallery') move(e.widget.images, i, 1) })">›</button>
            </div>
          </li>
        </ul>
      </div>
    </template>

    <!-- music -->
    <template v-if="w.kind === 'music'">
      <div class="rounded-md bg-brand-50 p-2 text-sm">
        <template v-if="w.src && byRef.get(w.src)">
          ♪ {{ byRef.get(w.src)!.originalName }}
          <audio :src="byRef.get(w.src)!.url" controls class="mt-2 w-full" preload="none" />
        </template>
        <template v-else>Belum ada audio. Upload MP3/M4A di tab Media lalu klik untuk memasang.</template>
      </div>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.autoplay" @change="set('autoplay', (e) => { if (e.widget.kind === 'music') e.widget.autoplay = ($event.target as HTMLInputElement).checked })" /> Putar otomatis (mulai saat tamu menyentuh layar)</label>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.loop" @change="set('loop', (e) => { if (e.widget.kind === 'music') e.widget.loop = ($event.target as HTMLInputElement).checked })" /> Ulangi</label>
      <p class="text-xs text-brand-500">Di undangan, musik tampil sebagai tombol bulat di pojok kanan bawah layar.</p>
    </template>

    <!-- gift -->
    <template v-if="w.kind === 'gift'">
      <div v-for="(acc, i) in w.accounts" :key="i" class="space-y-1 rounded-md border border-brand-100 p-2">
        <div class="flex items-center justify-between">
          <p :class="label">Rekening {{ i + 1 }}</p>
          <button type="button" class="text-xs text-rose-600" @click="set('accounts', (e) => { if (e.widget.kind === 'gift') e.widget.accounts.splice(i, 1) })">Hapus</button>
        </div>
        <input :value="acc.provider" :class="input" placeholder="Bank / e-wallet (BCA, GoPay…)" aria-label="Bank atau e-wallet" @input="set(`acc-${i}`, (e) => { if (e.widget.kind === 'gift') e.widget.accounts[i]!.provider = ($event.target as HTMLInputElement).value.slice(0, 40) })" />
        <input :value="acc.number" :class="input" placeholder="Nomor rekening / HP" aria-label="Nomor" inputmode="numeric" @input="set(`acc-${i}`, (e) => { if (e.widget.kind === 'gift') e.widget.accounts[i]!.number = ($event.target as HTMLInputElement).value.slice(0, 60) })" />
        <input :value="acc.holder" :class="input" placeholder="Atas nama" aria-label="Atas nama" @input="set(`acc-${i}`, (e) => { if (e.widget.kind === 'gift') e.widget.accounts[i]!.holder = ($event.target as HTMLInputElement).value.slice(0, 80) })" />
      </div>
      <UiButton v-if="w.accounts.length < 10" variant="secondary" block @click="set('accounts', (e) => { if (e.widget.kind === 'gift') e.widget.accounts.push({ provider: '', number: '', holder: '' }) })">+ Rekening</UiButton>
      <UiTextareaField :model-value="w.address" label="Alamat kirim hadiah (opsional)" :rows="3" @update:model-value="(v) => set('address', (e) => { if (e.widget.kind === 'gift') e.widget.address = v.slice(0, 500) })" />
    </template>

    <!-- story -->
    <template v-if="w.kind === 'story'">
      <div v-for="(item, i) in w.items" :key="i" class="space-y-1 rounded-md border border-brand-100 p-2">
        <div class="flex items-center justify-between gap-1">
          <p :class="label">Cerita {{ i + 1 }}</p>
          <span class="flex gap-1 text-xs">
            <button type="button" aria-label="Naikkan" @click="set('items', (e) => { if (e.widget.kind === 'story') move(e.widget.items, i, -1) })">↑</button>
            <button type="button" aria-label="Turunkan" @click="set('items', (e) => { if (e.widget.kind === 'story') move(e.widget.items, i, 1) })">↓</button>
            <button type="button" class="text-rose-600" @click="set('items', (e) => { if (e.widget.kind === 'story') e.widget.items.splice(i, 1) })">Hapus</button>
          </span>
        </div>
        <input :value="item.date" :class="input" placeholder="Waktu (2019, Juni 2023…)" aria-label="Waktu" @input="set(`item-${i}`, (e) => { if (e.widget.kind === 'story') e.widget.items[i]!.date = ($event.target as HTMLInputElement).value.slice(0, 40) })" />
        <input :value="item.title" :class="input" placeholder="Judul" aria-label="Judul" @input="set(`item-${i}`, (e) => { if (e.widget.kind === 'story') e.widget.items[i]!.title = ($event.target as HTMLInputElement).value.slice(0, 80) })" />
        <textarea :value="item.text" :class="input" rows="3" placeholder="Ceritanya…" aria-label="Isi cerita" @input="set(`item-${i}`, (e) => { if (e.widget.kind === 'story') e.widget.items[i]!.text = ($event.target as HTMLTextAreaElement).value.slice(0, 600) })" />
      </div>
      <UiButton v-if="w.items.length < 20" variant="secondary" block @click="set('items', (e) => { if (e.widget.kind === 'story') e.widget.items.push({ date: '', title: '', text: '' }) })">+ Cerita</UiButton>
    </template>

    <!-- wishes -->
    <template v-if="w.kind === 'wishes'">
      <p class="text-xs text-brand-500">Tamu selalu bisa menulis ucapan. Atur pesan suara dan video di bawah.</p>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.allowAudio" @change="set('allowAudio', (e) => { if (e.widget.kind === 'wishes') e.widget.allowAudio = ($event.target as HTMLInputElement).checked })" /> 🎙 Izinkan pesan suara (VN)</label>
      <EditorNumberField v-if="w.allowAudio" label="Durasi maks. pesan suara" suffix="detik" :model-value="w.maxAudioSeconds" :min="5" :max="120" :step="5" @update:model-value="(v) => set('maxAudio', (e) => { if (e.widget.kind === 'wishes') e.widget.maxAudioSeconds = Math.round(v) })" />
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.allowVideo" @change="set('allowVideo', (e) => { if (e.widget.kind === 'wishes') e.widget.allowVideo = ($event.target as HTMLInputElement).checked })" /> ◉ Izinkan video bulat</label>
      <EditorNumberField v-if="w.allowVideo" label="Durasi maks. video" suffix="detik" :model-value="w.maxVideoSeconds" :min="5" :max="60" :step="5" @update:model-value="(v) => set('maxVideo', (e) => { if (e.widget.kind === 'wishes') e.widget.maxVideoSeconds = Math.round(v) })" />
      <p class="text-xs text-brand-500">Ucapan yang masuk bisa disembunyikan atau dihapus di tab Ucapan pada halaman kelola undangan.</p>
    </template>

    <!-- live stream -->
    <template v-if="stream">
      <UiTextField
        :model-value="stream!.url"
        label="Link siaran (YouTube, Instagram, Zoom, Google Meet…)"
        placeholder="https://"
        :error="stream!.url && !isHttps(stream!.url) ? 'Link harus diawali https://' : undefined"
        @update:model-value="(v: string) => set('url', (e) => { if (e.widget.kind === 'stream') e.widget.url = v.trim().slice(0, 500) })"
      />
      <p v-if="stream!.url && streamPlatform(stream!.url)" class="text-xs text-brand-500">Terdeteksi: {{ streamPlatform(stream!.url) }}</p>
      <UiTextField :model-value="stream!.buttonText" label="Teks tombol" @update:model-value="(v: string) => set('streamButton', (e) => { if (e.widget.kind === 'stream') e.widget.buttonText = v.slice(0, 40) })" />
      <UiTextField :model-value="stream!.note" label="Keterangan" @update:model-value="(v: string) => set('streamNote', (e) => { if (e.widget.kind === 'stream') e.widget.note = v.slice(0, 240) })" />
    </template>

    <!-- video -->
    <template v-if="video">
      <UiTextField
        :model-value="video!.url"
        label="Link YouTube atau Vimeo"
        placeholder="https://youtu.be/…"
        :error="video!.url && !videoEmbed(video!.url) ? 'Link belum dikenali. Pakai link YouTube atau Vimeo.' : undefined"
        @update:model-value="(v: string) => set('videoUrl', (e) => { if (e.widget.kind === 'video') e.widget.url = v.trim().slice(0, 500) })"
      />
      <UiTextField :model-value="video!.caption" label="Keterangan di bawah video (opsional)" @update:model-value="(v: string) => set('videoCaption', (e) => { if (e.widget.kind === 'video') e.widget.caption = v.slice(0, 120) })" />
      <p class="text-xs text-brand-500">Video baru dimuat saat tamu menekan putar, jadi undangan tetap ringan.</p>
    </template>

    <!-- dress code -->
    <template v-if="dress">
      <UiTextField :model-value="dress.note" label="Keterangan" @update:model-value="(v: string) => set('dressNote', (e) => { if (e.widget.kind === 'dresscode') e.widget.note = v.slice(0, 240) })" />
      <div class="space-y-2">
        <p :class="label">Warna</p>
        <div v-for="(c, i) in dress.colors" :key="i" class="flex items-end gap-2">
          <div class="flex-1">
            <EditorColorField :label="`Warna ${i + 1}`" :model-value="c" :theme="theme" @update:model-value="(v?: ColorValue) => v && set(`dressColor${i}`, (e) => { if (e.widget.kind === 'dresscode') e.widget.colors[i] = v })" />
          </div>
          <button
            type="button"
            class="mb-1 rounded px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
            :disabled="dress.colors.length <= 1"
            @click="set('dressRemove', (e) => { if (e.widget.kind === 'dresscode' && e.widget.colors.length > 1) e.widget.colors.splice(i, 1) })"
          >
            Hapus
          </button>
        </div>
        <button
          v-if="dress.colors.length < 8"
          type="button"
          class="text-sm font-semibold text-brand-700 hover:underline"
          @click="set('dressAdd', (e) => { if (e.widget.kind === 'dresscode' && e.widget.colors.length < 8) e.widget.colors.push('$muted') })"
        >
          + Tambah warna
        </button>
      </div>
    </template>

    <!-- rsvp -->
    <template v-if="w.kind === 'rsvp'">
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.allowMaybe" @change="set('allowMaybe', (e) => { if (e.widget.kind === 'rsvp') e.widget.allowMaybe = ($event.target as HTMLInputElement).checked })" /> Tampilkan pilihan "Masih ragu"</label>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" :checked="w.askPax" @change="set('askPax', (e) => { if (e.widget.kind === 'rsvp') e.widget.askPax = ($event.target as HTMLInputElement).checked })" /> Tanyakan jumlah orang yang hadir</label>
      <UiTextField
        :model-value="w.whatsapp ?? ''"
        label="Nomor WhatsApp untuk konfirmasi (opsional)"
        placeholder="0812xxxxxxxx"
        @update:model-value="(v) => set('whatsapp', (e) => { if (e.widget.kind === 'rsvp') e.widget.whatsapp = v.replace(/[^0-9+()\s-]/g, '').slice(0, 24) })"
      />
      <p v-if="w.whatsapp && !whatsappNumber(w.whatsapp)" class="text-xs text-red-600">Nomor belum lengkap.</p>
      <p class="text-xs text-brand-500">
        Lewat link pribadi tamu (tab Tamu → salin link / kirim WhatsApp), RSVP tersimpan di sini dan jumlah orang dibatasi
        sesuai jatah tiap tamu. Bila nomor WhatsApp diisi, tamu dari link umum bisa konfirmasi dengan pesan WhatsApp
        yang sudah terisi, dan tamu dengan link pribadi bisa mengirimnya juga setelah menyimpan.
      </p>
    </template>

    <!-- look (all widgets) -->
    <div class="space-y-3 border-t border-brand-100 pt-4">
      <h3 class="text-xs font-semibold tracking-wide text-brand-500 uppercase">Tampilan</h3>
      <EditorFontField label="Font" :model-value="el.style.fontFamily" :theme="theme" @update:model-value="(v: FontValue) => set('font', (e) => (e.style.fontFamily = v))" />
      <EditorNumberField label="Ukuran teks" :model-value="el.style.fontSize" :min="8" :max="200" @update:model-value="(v) => set('size', (e) => (e.style.fontSize = v))" />
      <EditorColorField label="Warna teks" :model-value="el.style.color" :theme="theme" @update:model-value="(v?: ColorValue) => v && set('color', (e) => (e.style.color = v))" />
      <EditorColorField label="Warna aksen" :model-value="el.style.accent" :theme="theme" @update:model-value="(v?: ColorValue) => v && set('accent', (e) => (e.style.accent = v))" />
      <EditorColorField label="Warna kartu" :model-value="el.style.surface" :theme="theme" @update:model-value="(v?: ColorValue) => v && set('surface', (e) => (e.style.surface = v))" />
    </div>
  </section>
</template>
