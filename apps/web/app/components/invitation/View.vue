<script setup lang="ts">
import { type DesignDocument, googleFontHref, openingOf, presentationOf, resolveColor, usedFontFamilies, visibleSections } from '@wedding/design-schema';
import { type AssetUrlMap, buildPlaceholderData, type PublicGuestDto, type PublicWeddingInfo } from '@wedding/types';

/**
 * The invitation as guests see it: a phone-width column (centred on wide screens) with the
 * rendered design, or the plain layout when there is no design yet. Shared by /{slug} and the
 * owner's preview.
 */
const props = defineProps<{
  wedding: PublicWeddingInfo;
  design: DesignDocument | null;
  /** From the invitation link (?to=...); a polite default otherwise. */
  guestName?: string;
  /** URLs of the uploaded images the design uses. */
  assets?: AssetUrlMap;
  /** The guest behind a personal link (?g=), for RSVP. */
  guestLink?: { token: string; guest: PublicGuestDto } | null;
}>();

useNoPeek();

const data = computed(() => buildPlaceholderData(props.wedding, props.guestName || 'Bapak/Ibu/Saudara/i'));

// One stylesheet per family: a family Google rejects then cannot take the others down with it.
const fontLinks = computed(() => (props.design ? usedFontFamilies(props.design).map(googleFontHref) : []));
useHead(() => ({
  link: fontLinks.value.length
    ? [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        ...fontLinks.value.map((href) => ({ rel: 'stylesheet' as const, href })),
      ]
    : [],
}));

/**
 * Pre-paint guard for entrance animations: mark <html> before the first paint so animated elements
 * stay hidden until GSAP has set their starting state (Renderer adds .inv-ready). A timeout lifts
 * the guard even if GSAP never loads; reduced-motion visitors are never guarded.
 */
const GUARD = `(function(){try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;var d=document.documentElement;d.classList.add('inv-js');setTimeout(function(){d.classList.add('inv-ready')},4000)}catch(e){}})();`;
useHead(() => ({
  script: props.design ? [{ key: 'inv-guard', innerHTML: GUARD, tagPosition: 'head' as const }] : [],
}));

/**
 * Opening screen ("Buka Undangan"), unless the design turned it off. While it shows, the invitation
 * waits (entrance animations paused) a little zoomed in; opening zooms it back to normal.
 */
const opening = computed(() => (props.design ? openingOf(props.design) : null));
const stage = ref<'gate' | 'opening' | 'open'>(opening.value?.enabled ? 'gate' : 'open');
const page = ref<HTMLElement | null>(null);
function onOpen() {
  stage.value = 'opening';
}
function onZoomed(event: TransitionEvent) {
  // Let ScrollTrigger measure the page again now that it is no longer scaled.
  if (event.target === page.value && event.propertyName === 'transform') window.dispatchEvent(new Event('resize'));
}

/** Behind the column on wide screens: the theme's secondary colour, or the app's brand tone. */
const backdrop = computed(() => props.design?.theme.colors.secondary ?? '#f3ece0');

// ------------------------------------------------------------------ presentation

const presentation = computed(() => (props.design ? presentationOf(props.design) : null));
const slides = computed(() => presentation.value?.mode === 'slides');
const horizontal = computed(() => presentation.value?.mode === 'horizontal');
/** Either mode shows one section per screen, with the "3 / 9" counter. */
const stepped = computed(() => slides.value || horizontal.value);
const split = computed(() => presentation.value?.desktop === 'split');
/**
 * Full-screen desktop layout: the column grows to the screen's height (a 1920-tall section fills
 * one screen) and backgrounds reach the edges. Sideways mode keeps its own track, so not there.
 */
const full = computed(() => presentation.value?.desktop === 'full' && !horizontal.value);

/**
 * The split layout's panel: the chosen photo/video, else the cover's background video or image,
 * else a gradient of the theme colours.
 */
const side = computed(() => {
  const d = props.design;
  if (!d || !split.value) return null;
  const cover = visibleSections(d)[0];
  const asset = (ref?: string) => (ref?.startsWith('asset:') ? props.assets?.[ref.slice(6)] : undefined);
  const chosen = asset(presentation.value?.sideMedia);
  const video = chosen?.kind === 'video' ? chosen : asset(cover?.background.video);
  const image = chosen?.kind === 'image' ? chosen : asset(cover?.background.image);
  const c = d.theme.colors;
  return {
    video: video?.kind === 'video' ? video.url : null,
    image: image?.kind === 'image' ? image.url : null,
    fallback: `linear-gradient(160deg, ${c.primary}, ${resolveColor(cover?.background.color ?? '$background', d.theme)})`,
    script: `"${d.theme.fonts.script}", cursive`,
    heading: `"${d.theme.fonts.heading}", serif`,
  };
});
/**
 * The panel only shows from 960 px. Its video is mounted only there too: a hidden <video autoplay>
 * would still download and play on phones.
 */
const wide = ref(false);
let wideQuery: MediaQueryList | undefined;
const onWide = () => (wide.value = !!wideQuery?.matches);
onMounted(() => {
  wideQuery = window.matchMedia('(min-width: 960px)');
  onWide();
  wideQuery.addEventListener('change', onWide);
});
onBeforeUnmount(() => wideQuery?.removeEventListener('change', onWide));

const dateLabel = computed(() => (data.value.events as Record<string, { date?: string }> | undefined)?.akad?.date ?? '');

/** Sections the floating menu lists (the visible ones, in order). */
const menuSections = computed(() => (props.design ? visibleSections(props.design) : []));

/** Slides: the page snaps section by section; a small counter shows where the guest is. */
const current = ref(1);
const total = ref(0);
let sectionObserver: IntersectionObserver | undefined;
function watchSlides() {
  sectionObserver?.disconnect();
  if (!stepped.value || !page.value || typeof IntersectionObserver === 'undefined') return;
  const all = [...page.value.querySelectorAll<HTMLElement>('.inv-section')];
  total.value = all.length;
  sectionObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) current.value = all.indexOf(e.target as HTMLElement) + 1;
    },
    { threshold: 0.55 },
  );
  all.forEach((s) => sectionObserver!.observe(s));
}
watch(
  () => stepped.value && stage.value === 'open',
  (on) => {
    document.documentElement.classList.toggle('inv-slides', on && slides.value);
    if (on) nextTick(watchSlides);
  },
);
onMounted(() => {
  if (stepped.value && stage.value === 'open') {
    if (slides.value) document.documentElement.classList.add('inv-slides');
    nextTick(watchSlides);
  }
});
onBeforeUnmount(() => {
  sectionObserver?.disconnect();
  document.documentElement.classList.remove('inv-slides');
});
</script>

<template>
  <main class="min-h-screen" :class="{ 'inv-split': split, 'inv-full': full }" :style="{ backgroundColor: backdrop }">
    <aside v-if="side" class="inv-side" aria-hidden="true" :style="{ background: side.fallback }">
      <video v-if="side.video && wide" class="inv-side-media" :src="side.video" :poster="side.image ?? undefined" autoplay muted loop playsinline />
      <img v-else-if="side.image" class="inv-side-media" :src="side.image" alt="" loading="lazy" />
      <div class="inv-side-shade" />
      <div class="inv-side-names">
        <p :style="{ fontFamily: side.script }">{{ wedding.couple.groom.nickname }} <span>&amp;</span> {{ wedding.couple.bride.nickname }}</p>
        <p v-if="dateLabel" class="inv-side-date" :style="{ fontFamily: side.heading }">{{ dateLabel }}</p>
      </div>
    </aside>
    <div
      ref="page"
      class="inv-page mx-auto w-full max-w-[480px] shadow-xl"
      :class="{ 'inv-page--waiting': stage === 'gate' }"
      @transitionend="onZoomed"
    >
      <InvitationRenderer
        v-if="design"
        :document="design"
        :data="data"
        :assets="assets ?? {}"
        :wedding="wedding"
        :guest-link="guestLink ?? undefined"
        :paused="stage === 'gate'"
        :slides="slides"
        :horizontal="horizontal"
        :bleed="full"
      />
      <InvitationSimplePage v-else :wedding="wedding" />
    </div>
    <p v-if="stepped && stage === 'open' && total > 1" class="inv-slide-count" aria-hidden="true">{{ current }} / {{ total }}</p>
    <InvitationOpening
      v-if="design && opening && stage !== 'open'"
      :document="design"
      :data="data"
      :assets="assets ?? {}"
      :button-text="opening.buttonText"
      :full="full"
      @open="onOpen"
      @done="stage = 'open'"
    />
    <InvitationNavMenu v-if="design && presentation?.menu && stage === 'open' && menuSections.length > 2" :sections="menuSections" :theme="design.theme" />
    <InvitationCheckinPass
      v-if="guestLink && stage === 'open'"
      :guest="guestLink.guest"
      :theme="design?.theme ?? null"
      :couple="`${wedding.couple.groom.nickname} & ${wedding.couple.bride.nickname}`"
    />
  </main>
</template>

<style>
/* See useNoPeek: photos cannot be dragged out or saved with a long press on phones. */
html.inv-no-peek img,
html.inv-no-peek video {
  -webkit-touch-callout: none;
  -webkit-user-drag: none;
  user-select: none;
}
.inv-page {
  transform-origin: 50% 50vh;
  transition:
    transform 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.35s,
    opacity 1.2s ease-out 0.35s;
}
.inv-page--waiting {
  transform: scale(1.12);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .inv-page {
    transition: none;
  }
}

/* Slides: one section per swipe or wheel step; tall sections can still be scrolled through. */
html.inv-slides {
  scroll-snap-type: y mandatory;
}
html.inv-slides .inv-section {
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
.inv-slide-count {
  position: fixed;
  bottom: 18px;
  left: 50%;
  z-index: 30;
  translate: -50% 0;
  margin: 0;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.35);
  color: #fff;
  font: 600 12px/1.4 system-ui, sans-serif;
  letter-spacing: 0.08em;
  backdrop-filter: blur(6px);
}

/*
 * Full-screen desktop layout (see InvitationRenderer's bleed): no frame or shadow; the column is as
 * wide as a canvas-wide, screen-tall section (1080 x 1920 -> 56.25 % of the screen height).
 */
@media (min-width: 960px) {
  .inv-full {
    overflow-x: clip;
  }
  .inv-full .inv-page {
    max-width: max(480px, 56.25svh);
    box-shadow: none;
  }
}

/* Split desktop layout: a large photo/video panel on the left, the invitation on the right. */
.inv-side {
  display: none;
}
@media (min-width: 960px) {
  .inv-split {
    display: flex;
    align-items: flex-start;
  }
  .inv-split .inv-side {
    position: sticky;
    top: 0;
    display: block;
    flex: 1;
    height: 100vh;
    overflow: hidden;
  }
  .inv-split .inv-page {
    flex: none;
    width: 480px;
    margin: 0;
  }
  .inv-split .inv-slide-count {
    left: auto;
    right: 240px;
    translate: 50% 0;
  }
}
.inv-side-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.inv-side-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0) 55%);
}
.inv-side-names {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 8vh;
  color: #fff;
  text-align: center;
  text-shadow: 0 2px 18px rgb(0 0 0 / 0.35);
}
.inv-side-names p {
  margin: 0;
  font-size: clamp(40px, 4.6vw, 84px);
  line-height: 1.1;
}
.inv-side-names span {
  font-size: 0.6em;
}
.inv-side-names .inv-side-date {
  margin-top: 0.6em;
  font-size: clamp(13px, 1.1vw, 18px);
  letter-spacing: 0.3em;
  text-transform: uppercase;
}
</style>
