<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { type AssetUrlMap, resolveAssetUrl } from '@wedding/types';

/**
 * Photo gallery. Layouts (see GALLERY_LAYOUTS): grid, slide (one photo at a time), carousel,
 * bento, mosaic, stagger (two offset columns) and stack (3D stack, the middle card in focus).
 * Tapping a photo opens it full screen; in slide and stack a tap on a side card moves to it first.
 */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'gallery' }>;
  assets: AssetUrlMap;
  u: (units: number) => string;
  interactive: boolean;
}>();

const images = computed(() =>
  props.widget.images
    .map((ref) => ({ ref, url: resolveAssetUrl(ref, props.assets), kind: props.assets[ref.slice(6)]?.kind }))
    .filter((img): img is { ref: string; url: string; kind: 'image' } => !!img.url && img.kind === 'image'),
);
const count = computed(() => images.value.length);
const layout = computed(() => props.widget.layout);
const pad = (n: number) => String(n).padStart(2, '0');

// ---- lightbox
const open = ref<number | null>(null);
const current = computed(() => (open.value === null ? null : (images.value[open.value] ?? null)));
const show = (i: number) => {
  if (props.interactive) open.value = i;
};
const step = (delta: number) => {
  if (open.value === null) return;
  open.value = (open.value + delta + count.value) % count.value;
};
function onKey(e: KeyboardEvent) {
  if (open.value === null) return;
  if (e.key === 'Escape') open.value = null;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
}

// ---- slide and stack: the photo in focus
const active = ref(0);
const strip = ref<HTMLElement | null>(null);
function goTo(i: number, smooth = true) {
  const n = count.value;
  if (!n) return;
  const next = ((i % n) + n) % n;
  active.value = next;
  if (layout.value === 'slide' && strip.value) {
    strip.value.scrollTo({ left: next * strip.value.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  }
}
/** The guest swiped the slide strip: follow where it came to rest. */
let scrollFrame = 0;
function onStripScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = requestAnimationFrame(() => {
    const el = strip.value;
    if (el?.clientWidth) active.value = Math.round(el.scrollLeft / el.clientWidth);
  });
}
function tapStack(i: number) {
  if (i === active.value) show(i);
  else goTo(i);
  pauseAutoplay();
}

/** Stack: how far card i sits from the one in focus (wrapping around, so the stack never ends). */
function stackOffset(i: number) {
  const n = count.value;
  let d = i - active.value;
  if (n > 2) {
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
  }
  return d;
}
function stackStyle(i: number) {
  const d = stackOffset(i);
  const k = Math.min(Math.abs(d), 3);
  const sign = Math.sign(d);
  // Offsets are in card heights (translate percentages are the card's own size).
  const y = [0, 72, 108, 125][k]! * sign;
  const scale = [1, 0.9, 0.8, 0.72][k]!;
  const tilt = [0, 26, 38, 44][k]! * -sign;
  return {
    transform: `translate3d(-50%, calc(-50% + ${y}%), ${-k * 60}px) rotateX(${tilt}deg) scale(${scale})`,
    filter: k ? `blur(${k * 1.2}px) brightness(${1 - k * 0.12})` : 'none',
    opacity: k >= 3 ? 0 : 1,
    zIndex: 10 - k,
    borderRadius: props.u(props.widget.radius),
  };
}

// ---- autoplay (slide and stack), paused off-screen, after the guest touches it, and for reduced motion
const root = ref<HTMLElement | null>(null);
let timer: ReturnType<typeof setInterval> | undefined;
let visible = false;
let observer: IntersectionObserver | undefined;
let resumeAt = 0;
function pauseAutoplay() {
  resumeAt = Date.now() + 8000;
}
function tick() {
  if (!visible || Date.now() < resumeAt || open.value !== null) return;
  goTo(active.value + 1);
}
function setupAutoplay() {
  clearInterval(timer);
  observer?.disconnect();
  const wanted = props.interactive && props.widget.autoplay && (layout.value === 'slide' || layout.value === 'stack') && count.value > 1;
  if (!wanted || !root.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  observer = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting), { threshold: 0.5 });
  observer.observe(root.value);
  timer = setInterval(tick, 4000);
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  setupAutoplay();
});
watch(() => [props.widget.autoplay, layout.value, count.value, props.interactive], () => {
  if (active.value >= count.value) active.value = 0;
  setupAutoplay();
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  clearInterval(timer);
  observer?.disconnect();
  cancelAnimationFrame(scrollFrame);
});

const gap = computed(() => props.u(props.widget.gap));
const radius = computed(() => props.u(props.widget.radius));
/** Mosaic: every 7 photos fill three rows of three, the 1st and 6th twice as wide. */
const mosaicWide = (i: number) => i % 7 === 0 || i % 7 === 5;
/** Bento: every 6 photos, a big one (two by two) on alternating sides. */
const bentoBig = (i: number) => i % 6 === 0;
const bentoRight = (i: number) => Math.floor(i / 6) % 2 === 1;
/** Stagger: portrait frames of a few heights, so the two columns do not line up. */
const STAGGER = ['4 / 5', '3 / 4', '1 / 1', '3 / 4'];
const columnsOf = computed(() => [
  images.value.map((img, i) => ({ ...img, i })).filter((x) => x.i % 2 === 0),
  images.value.map((img, i) => ({ ...img, i })).filter((x) => x.i % 2 === 1),
]);
</script>

<template>
  <div ref="root" class="w-scroll w-gallery" :class="{ 'w-gallery-fixed': layout === 'slide' || layout === 'stack' || layout === 'carousel' }">
    <p v-if="!images.length" class="w-card" style="text-align: center">Tambahkan foto dari tab Media di editor.</p>

    <!-- one photo at a time -->
    <div v-else-if="layout === 'slide'" class="w-slide" :style="{ borderRadius: radius }">
      <div ref="strip" class="w-slide__strip" @scroll.passive="onStripScroll" @pointerdown="pauseAutoplay">
        <button v-for="(img, i) in images" :key="img.ref" type="button" class="w-slide__item" :aria-label="`Foto ${i + 1}`" @click="show(i)">
          <img :src="img.url" alt="" :loading="i < 2 ? 'eager' : 'lazy'" decoding="async" />
        </button>
      </div>
      <template v-if="count > 1">
        <button type="button" class="w-slide__nav w-slide__prev" aria-label="Foto sebelumnya" @click="pauseAutoplay(); goTo(active - 1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" class="w-slide__nav w-slide__next" aria-label="Foto berikutnya" @click="pauseAutoplay(); goTo(active + 1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
        <div class="w-slide__foot" aria-hidden="true">
          <span>{{ pad(active + 1) }}</span>
          <span class="w-slide__bar"><span :style="{ width: `${((active + 1) / count) * 100}%` }" /></span>
          <span>{{ pad(count) }}</span>
        </div>
      </template>
    </div>

    <!-- 3D stack -->
    <div v-else-if="layout === 'stack'" class="w-stack">
      <button
        v-for="(img, i) in images"
        :key="img.ref"
        type="button"
        class="w-stack__card"
        :class="{ 'is-active': i === active }"
        :style="stackStyle(i)"
        :aria-label="i === active ? `Buka foto ${i + 1}` : `Tampilkan foto ${i + 1}`"
        :tabindex="Math.abs(stackOffset(i)) > 1 ? -1 : 0"
        @click="tapStack(i)"
      >
        <img :src="img.url" alt="" loading="lazy" decoding="async" />
      </button>
      <p v-if="count > 1" class="w-stack__count" aria-hidden="true">
        <span>{{ pad(active + 1) }}</span><i />{{ pad(count) }}
      </p>
    </div>

    <!-- a row peeking in from the side -->
    <div v-else-if="layout === 'carousel'" class="w-gallery-carousel" :style="{ gap }">
      <button v-for="(img, i) in images" :key="img.ref" type="button" class="w-gallery-slide" :aria-label="`Foto ${i + 1}`" @click="show(i)">
        <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: radius }" />
      </button>
    </div>

    <!-- bento: a big photo among small ones -->
    <div v-else-if="layout === 'bento'" class="w-bento" :style="{ gap, '--gap': gap }">
      <button
        v-for="(img, i) in images"
        :key="img.ref"
        type="button"
        class="w-gallery-item"
        :class="{ 'is-big': bentoBig(i), 'is-right': bentoBig(i) && bentoRight(i) }"
        :aria-label="`Foto ${i + 1}`"
        @click="show(i)"
      >
        <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: radius }" />
      </button>
    </div>

    <!-- editorial mosaic -->
    <div v-else-if="layout === 'mosaic'" class="w-mosaic" :style="{ gap, '--gap': gap }">
      <button
        v-for="(img, i) in images"
        :key="img.ref"
        type="button"
        class="w-gallery-item"
        :class="{ 'is-wide': mosaicWide(i) && !(i === count - 1 && i % 7 === 0) }"
        :aria-label="`Foto ${i + 1}`"
        @click="show(i)"
      >
        <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: radius }" />
      </button>
    </div>

    <!-- two offset columns -->
    <div v-else-if="layout === 'stagger'" class="w-stagger" :style="{ gap, '--gap': gap }">
      <div v-for="(col, c) in columnsOf" :key="c" class="w-stagger__col" :style="{ gap }">
        <button v-for="img in col" :key="img.ref" type="button" class="w-gallery-item" :aria-label="`Foto ${img.i + 1}`" @click="show(img.i)">
          <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: radius, aspectRatio: STAGGER[img.i % STAGGER.length] }" />
        </button>
      </div>
    </div>

    <!-- film archive: loose two-column prints, numbered -->
    <div v-else-if="layout === 'film'" class="w-film" :style="{ rowGap: gap }">
      <figure v-for="(img, i) in images" :key="img.ref" class="w-film__item" :class="[`is-${i % 4}`, { 'is-framed': i % 5 === 1 || i % 5 === 3 }]">
        <button type="button" class="w-gallery-item" :aria-label="`Foto ${i + 1}`" @click="show(i)">
          <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: radius }" />
        </button>
        <figcaption aria-hidden="true">
          <span>{{ pad(i + 1) }} /</span>
          <svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8" /></svg>
        </figcaption>
      </figure>
    </div>

    <!-- grid -->
    <div v-else class="w-gallery-grid" :style="{ gridTemplateColumns: `repeat(${widget.columns}, 1fr)`, gap }">
      <button v-for="(img, i) in images" :key="img.ref" type="button" class="w-gallery-item" :aria-label="`Foto ${i + 1}`" @click="show(i)">
        <img :src="img.url" alt="" loading="lazy" decoding="async" :style="{ borderRadius: radius, aspectRatio: '1', height: 'auto' }" />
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
        <template v-if="count > 1">
          <button type="button" class="w-lightbox__btn w-lightbox__prev" aria-label="Sebelumnya" @click="step(-1)">‹</button>
          <button type="button" class="w-lightbox__btn w-lightbox__next" aria-label="Berikutnya" @click="step(1)">›</button>
        </template>
        <p class="w-lightbox__count">{{ open + 1 }} / {{ count }}</p>
      </div>
    </Teleport>
  </div>
</template>

<style>
/* Row heights below are measured against the gallery's own width (cqw). */
.inv-widget .w-gallery {
  container-type: inline-size;
}
/* Layouts that fill the widget box exactly never scroll inside it. */
.inv-widget .w-scroll.w-gallery-fixed {
  overflow: hidden;
}
.w-gallery-item,
.w-gallery-slide,
.w-slide__item,
.w-stack__card {
  display: block;
  padding: 0;
  border: 0;
  background: none;
}
.w-gallery-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.w-gallery-grid {
  display: grid;
}

/* ---- slide: one photo per screen of the strip */
.w-slide {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: rgb(0 0 0 / 0.06);
}
.w-slide__strip {
  display: flex;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}
.w-slide__strip::-webkit-scrollbar {
  display: none;
}
.w-slide__item {
  flex: 0 0 100%;
  height: 100%;
  scroll-snap-align: center;
  scroll-snap-stop: always;
}
.w-slide__item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.w-slide__nav {
  position: absolute;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.4em;
  height: 2.4em;
  translate: 0 -50%;
  border: 1px solid rgb(255 255 255 / 0.5);
  border-radius: 50%;
  background: rgb(0 0 0 / 0.28);
  color: #fff;
  backdrop-filter: blur(6px);
}
.w-slide__nav svg {
  width: 1.1em;
  height: 1.1em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.w-slide__prev {
  left: 0.8em;
}
.w-slide__next {
  right: 0.8em;
}
.w-slide__foot {
  position: absolute;
  left: 50%;
  bottom: 0.9em;
  display: flex;
  align-items: center;
  gap: 0.7em;
  translate: -50% 0;
  padding: 0.35em 0.9em;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.3);
  color: #fff;
  font-size: 0.6em;
  letter-spacing: 0.12em;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(6px);
}
.w-slide__bar {
  position: relative;
  width: 5em;
  height: 1px;
  background: rgb(255 255 255 / 0.4);
}
.w-slide__bar span {
  position: absolute;
  inset: 0 auto 0 0;
  background: #fff;
  transition: width 0.4s ease;
}

/* ---- stack: cards in 3D, the middle one in focus */
.w-stack {
  position: absolute;
  inset: 0;
  perspective: 1400px;
  overflow: hidden;
}
.w-stack__card {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 84%;
  height: 42%;
  overflow: hidden;
  box-shadow: 0 1.2em 2.4em rgb(0 0 0 / 0.35);
  transition:
    transform 0.75s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.75s ease,
    opacity 0.5s ease;
  will-change: transform;
}
.w-stack__card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.w-stack__count {
  position: absolute;
  right: 0.2em;
  bottom: 0.2em;
  display: flex;
  align-items: center;
  gap: 0.5em;
  margin: 0;
  color: var(--w-muted);
  font-size: 0.55em;
  letter-spacing: 0.2em;
  font-variant-numeric: tabular-nums;
}
.w-stack__count span {
  color: var(--w-color);
}
.w-stack__count i {
  display: block;
  width: 2.4em;
  height: 1px;
  background: currentColor;
}

/* ---- carousel */
.w-gallery-carousel {
  display: flex;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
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

/* ---- bento and mosaic: three columns, rows sized from the widget's width */
.w-bento,
.w-mosaic {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-flow: dense;
}
.w-bento {
  grid-auto-rows: calc((100cqw - 2 * var(--gap)) / 3);
}
.w-bento .is-big {
  grid-column: 1 / span 2;
  grid-row: span 2;
}
.w-bento .is-big.is-right {
  grid-column: 2 / span 2;
}
.w-mosaic {
  grid-auto-rows: calc((100cqw - 2 * var(--gap)) / 3 * 4 / 3);
}
.w-mosaic .is-wide {
  grid-column: span 2;
}

/* ---- stagger: two columns, the right one set lower */
.w-stagger {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
}
.w-stagger__col {
  display: flex;
  flex-direction: column;
}
.w-stagger__col:nth-child(2) {
  padding-top: 18%;
}
.w-stagger .w-gallery-item img {
  height: auto;
}

/* ---- film archive: two loose columns, prints of a few sizes, numbered underneath */
.w-film {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 9%;
  align-items: start;
}
.w-film__item {
  margin: 0;
}
.w-film__item.is-0 {
  grid-column: 1;
}
.w-film__item.is-1 {
  grid-column: 2;
  width: 64%;
  justify-self: end;
}
.w-film__item.is-2 {
  grid-column: 1;
  width: 72%;
  margin-top: 10%;
}
.w-film__item.is-3 {
  grid-column: 2;
}
.w-film .w-gallery-item img {
  height: auto;
  aspect-ratio: 4 / 5;
}
.w-film__item.is-1 .w-gallery-item img {
  aspect-ratio: 3 / 4;
}
.w-film__item.is-2 .w-gallery-item img {
  aspect-ratio: 1;
}
/* A print in a paper frame. */
.w-film__item.is-framed .w-gallery-item img {
  box-sizing: border-box;
  padding: 4%;
  background: #f4f0e6;
}
.w-film figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.5em;
  color: var(--w-color);
  font-size: 0.5em;
  font-style: italic;
  letter-spacing: 0.06em;
  opacity: 0.75;
}
.w-film figcaption svg {
  width: 1.3em;
  height: 1.3em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* ---- lightbox */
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
@media (prefers-reduced-motion: reduce) {
  .w-stack__card,
  .w-slide__bar span {
    transition: none;
  }
}
</style>
