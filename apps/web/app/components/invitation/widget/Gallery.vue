<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { type AssetUrlMap, resolveAssetUrl } from '@wedding/types';

const props = defineProps<{
  widget: Extract<Widget, { kind: 'gallery' }>;
  assets: AssetUrlMap;
  u: (units: number) => string;
  interactive: boolean;
}>();

const images = computed(() =>
  props.widget.images
    .map((ref) => ({ ref, url: resolveAssetUrl(ref, props.assets), kind: props.assets[ref.slice(6)]?.kind }))
    .filter((img): img is { ref: string; url: string; kind: 'image' } => !!img.url && img.kind !== 'audio'),
);

// ---- lightbox
const open = ref<number | null>(null);
const current = computed(() => (open.value === null ? null : (images.value[open.value] ?? null)));
const show = (i: number) => {
  if (props.interactive) open.value = i;
};
const step = (delta: number) => {
  if (open.value === null) return;
  open.value = (open.value + delta + images.value.length) % images.value.length;
};
function onKey(e: KeyboardEvent) {
  if (open.value === null) return;
  if (e.key === 'Escape') open.value = null;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="w-scroll">
    <p v-if="!images.length" class="w-card" style="text-align: center">Tambahkan foto dari tab Media di editor.</p>
    <div
      v-else-if="widget.layout === 'grid'"
      class="w-gallery-grid"
      :style="{ gridTemplateColumns: `repeat(${widget.columns}, 1fr)`, gap: u(widget.gap) }"
    >
      <button v-for="(img, i) in images" :key="img.ref" type="button" class="w-gallery-item" :aria-label="`Foto ${i + 1}`" @click="show(i)">
        <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: u(widget.radius) }" />
      </button>
    </div>
    <div v-else class="w-gallery-carousel" :style="{ gap: u(widget.gap) }">
      <button v-for="(img, i) in images" :key="img.ref" type="button" class="w-gallery-slide" :aria-label="`Foto ${i + 1}`" @click="show(i)">
        <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: u(widget.radius) }" />
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="open !== null && current"
        class="w-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="Galeri foto"
        @click.self="open = null"
      >
        <img :src="current.url" alt="" />
        <button type="button" class="w-lightbox__btn w-lightbox__close" aria-label="Tutup" @click="open = null">✕</button>
        <template v-if="images.length > 1">
          <button type="button" class="w-lightbox__btn w-lightbox__prev" aria-label="Sebelumnya" @click="step(-1)">‹</button>
          <button type="button" class="w-lightbox__btn w-lightbox__next" aria-label="Berikutnya" @click="step(1)">›</button>
        </template>
        <p class="w-lightbox__count">{{ open + 1 }} / {{ images.length }}</p>
      </div>
    </Teleport>
  </div>
</template>

<style>
.w-gallery-grid {
  display: grid;
}
.w-gallery-item,
.w-gallery-slide {
  display: block;
  padding: 0;
  border: 0;
  background: none;
}
.w-gallery-item img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
}
.w-gallery-carousel {
  display: flex;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
}
.w-gallery-slide {
  flex: 0 0 82%;
  height: 100%;
  scroll-snap-align: center;
}
.w-gallery-slide img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.w-lightbox {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 0.9);
}
.w-lightbox img {
  max-width: 94vw;
  max-height: 86vh;
  object-fit: contain;
}
.w-lightbox__btn {
  position: absolute;
  border: 0;
  border-radius: 999px;
  width: 44px;
  height: 44px;
  background: rgb(255 255 255 / 0.15);
  color: #fff;
  font-size: 24px;
  cursor: pointer;
}
.w-lightbox__close {
  top: 16px;
  right: 16px;
}
.w-lightbox__prev {
  left: 12px;
  top: 50%;
}
.w-lightbox__next {
  right: 12px;
  top: 50%;
}
.w-lightbox__count {
  position: absolute;
  bottom: 16px;
  color: #fff;
  font: 14px system-ui;
}
</style>
