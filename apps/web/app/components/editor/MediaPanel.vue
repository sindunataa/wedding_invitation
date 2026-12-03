<script setup lang="ts">
import { ASSET_LIMITS, type AssetDto, type AssetListResponse } from '@wedding/types';
import type { UploadState } from '~/composables/useWeddingAssets';

defineProps<{
  assets: AssetDto[];
  usage: AssetListResponse['usage'] | null;
  uploads: UploadState[];
  loadError: string;
  /** What a click does with the selected element (shown as a hint). */
  hint: string;
}>();
const emit = defineEmits<{
  upload: [files: File[]];
  pick: [asset: AssetDto];
  remove: [asset: AssetDto, force: boolean];
}>();

const input = ref<HTMLInputElement | null>(null);
const dragging = ref(false);
const confirmId = ref<string | null>(null);

function onFiles(list: FileList | null | undefined) {
  const files = [...(list ?? [])];
  if (files.length) emit('upload', files);
  if (input.value) input.value.value = '';
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  onFiles(event.dataTransfer?.files);
}

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
const accept = [...ASSET_LIMITS.acceptedMimeTypes, ...ASSET_LIMITS.acceptedAudioTypes, ...ASSET_LIMITS.acceptedVideoTypes, '.mp3', '.m4a', '.mov'].join(',');
</script>

<template>
  <div class="space-y-3">
    <div
      class="rounded-lg border-2 border-dashed p-4 text-center text-sm transition"
      :class="dragging ? 'border-brand-700 bg-brand-50' : 'border-brand-100'"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <p class="text-brand-700">Tarik foto, musik, atau video ke sini atau</p>
      <UiButton variant="secondary" class="mt-2" @click="input?.click()">Pilih file</UiButton>
      <input ref="input" type="file" class="hidden" multiple :accept="accept" @change="onFiles(($event.target as HTMLInputElement).files)" />
      <p class="mt-2 text-xs text-brand-500">
        Foto JPG/PNG/WebP/AVIF/GIF (maks. {{ ASSET_LIMITS.maxUploadBytes / 1024 / 1024 }} MB) · musik MP3/M4A/OGG
        (maks. {{ ASSET_LIMITS.maxAudioBytes / 1024 / 1024 }} MB) · video latar MP4/MOV/WebM (maks.
        {{ ASSET_LIMITS.maxVideoBytes / 1024 / 1024 }} MB)
      </p>
    </div>

    <ul v-if="uploads.length" class="space-y-1 text-xs" aria-live="polite">
      <li v-for="u in uploads" :key="u.key" class="flex items-start gap-2">
        <span
          class="mt-1 size-2 shrink-0 rounded-full"
          :class="u.status === 'uploading' ? 'animate-pulse bg-amber-400' : u.status === 'done' ? 'bg-emerald-500' : 'bg-rose-500'"
        />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-brand-900">{{ u.name }}</span>
          <span v-if="u.error" class="text-rose-600">{{ u.error }}</span>
          <span v-else-if="u.status === 'uploading'" class="text-brand-500">Mengunggah & mengoptimalkan…</span>
        </span>
      </li>
    </ul>

    <p v-if="loadError" class="text-sm text-rose-600">{{ loadError }}</p>
    <p v-else-if="!assets.length" class="text-sm text-brand-500">Belum ada file.</p>
    <p v-else class="text-xs text-brand-500">{{ hint }}</p>

    <ul class="grid grid-cols-2 gap-2">
      <li v-for="asset in assets" :key="asset.id" class="group relative">
        <button
          type="button"
          class="block aspect-square w-full overflow-hidden rounded-lg border border-brand-100 bg-brand-50 focus-visible:ring-4 focus-visible:ring-brand-300"
          :title="asset.originalName"
          @click="emit('pick', asset)"
        >
          <img v-if="asset.thumbUrl" :src="asset.thumbUrl" :alt="asset.originalName" class="h-full w-full object-cover" loading="lazy" />
          <span v-else-if="asset.kind === 'video'" class="relative block h-full w-full bg-black">
            <video :src="`${asset.url}#t=0.5`" class="h-full w-full object-cover" muted playsinline preload="metadata" />
            <span class="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">▶ Video</span>
          </span>
          <span v-else class="flex h-full flex-col items-center justify-center gap-1 p-2 text-center">
            <span class="text-2xl text-brand-700" aria-hidden="true">♪</span>
            <span class="line-clamp-2 text-xs break-all text-brand-700">{{ asset.originalName }}</span>
          </span>
        </button>
        <div v-if="confirmId === asset.id" class="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg bg-white/95 p-1 text-center text-xs">
          <span>Hapus foto?</span>
          <div class="flex gap-1">
            <button type="button" class="rounded bg-rose-600 px-2 py-1 font-semibold text-white" @click="emit('remove', asset, false); confirmId = null">Hapus</button>
            <button type="button" class="rounded px-2 py-1" @click="confirmId = null">Batal</button>
          </div>
        </div>
        <button
          v-else
          type="button"
          class="absolute top-1 right-1 rounded bg-white/90 px-1.5 py-0.5 text-xs text-brand-700 opacity-0 shadow group-hover:opacity-100 focus:opacity-100"
          :aria-label="`Hapus ${asset.originalName}`"
          @click="confirmId = asset.id"
        >
          Hapus
        </button>
      </li>
    </ul>

    <p v-if="usage" class="border-t border-brand-100 pt-2 text-xs text-brand-500">
      {{ usage.count }}/{{ usage.maxCount }} foto · {{ mb(usage.bytes) }}/{{ mb(usage.maxBytes) }} MB
    </p>
  </div>
</template>
