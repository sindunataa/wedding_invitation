<script setup lang="ts">
import {
  type Animation,
  type ColorValue,
  cqw,
  type DesignDocument,
  type DesignElement,
  type DesignSection,
  type ImageElement,
  ornamentIdOf,
  type PlaceholderData,
  resolveColor,
  resolveFont,
  resolvePlaceholders,
  type ShapeElement,
  type TextElement,
  visibleSections,
} from '@wedding/design-schema';
import { type AssetUrlMap, type PublicGuestDto, type PublicWeddingInfo, resolveAssetUrl, resolveImageSrc } from '@wedding/types';

/**
 * Draws a Design JSON document as plain HTML/CSS (no canvas): the public invitation, previews and
 * gallery thumbnails. Every length is in `cqw` of the invitation column, so the layout matches the
 * editor at any width.
 *
 * Each element is four nested boxes so their transforms never fight:
 *   .inv-el (position/size/opacity) > .inv-par (parallax) > .inv-rot (rotation) > .inv-anim (entrance)
 * Entrance animations, parallax and the idle sway of built-in ornaments run with GSAP +
 * ScrollTrigger in the browser only.
 */
const props = withDefaults(
  defineProps<{
    document: DesignDocument;
    data: PlaceholderData;
    /** URLs of uploaded images (`asset:<id>`). */
    assets?: AssetUrlMap;
    /** Event dates and places for widgets (countdown, map). Missing in template thumbnails. */
    wedding?: PublicWeddingInfo;
    /** The guest behind a personal link (?g=), for RSVP. */
    guestLink?: { token: string; guest: PublicGuestDto };
    /** false for thumbnails: no animations and widgets stay static (no sound, map or clock). */
    animate?: boolean;
    /** Holds back entrance animations and parallax (behind the opening screen) until it turns false. */
    paused?: boolean;
    /**
     * Slides mode: every section fills at least one screen (its design centred, its background
     * stretched to the edges) and the page snaps section by section.
     */
    slides?: boolean;
  }>(),
  { assets: () => ({}), wedding: undefined, guestLink: undefined, animate: true, paused: false, slides: false },
);

/** Fabric's line height is fontSize × lineHeight × 1.13; CSS needs the same factor to match. */
const FABRIC_LINE_HEIGHT_FACTOR = 1.13;

const width = computed(() => props.document.canvas.width);
const guestName = computed(() => {
  const guest = props.data.guest as { name?: unknown } | undefined;
  return typeof guest?.name === 'string' ? guest.name : undefined;
});
const theme = computed(() => props.document.theme);
const sections = computed(() => visibleSections(props.document));
const u = (units: number) => cqw(units, width.value);
const color = (value: ColorValue | undefined) => (value ? resolveColor(value, theme.value) : undefined);

/** The section's background video URL (uploaded videos only). */
function videoOf(section: DesignSection): string | null {
  const ref = section.background.video;
  const asset = ref?.startsWith('asset:') ? props.assets[ref.slice('asset:'.length)] : undefined;
  return asset?.kind === 'video' ? asset.url : null;
}

function sectionStyle(section: DesignSection) {
  const bg = section.background;
  const image = resolveAssetUrl(bg.image, props.assets);
  return {
    // In slides mode the section grows to the screen and centres its design box (see .inv-box).
    ...(props.slides ? { minHeight: '100svh' } : { height: u(section.height) }),
    backgroundColor: color(bg.color) ?? theme.value.colors.background,
    backgroundImage: image ? `url("${image}")` : undefined,
    backgroundSize: bg.imageFit === 'repeat' ? 'auto' : bg.imageFit,
    backgroundRepeat: bg.imageFit === 'repeat' ? 'repeat' : 'no-repeat',
    backgroundPosition: 'center',
  };
}

const boxStyle = (el: DesignElement) => ({
  left: u(el.x),
  top: u(el.y),
  width: u(el.width),
  height: u(el.height),
  opacity: el.opacity,
});
const rotStyle = (el: DesignElement) => (el.rotation ? { transform: `rotate(${el.rotation}deg)` } : undefined);
const animated = (a: Animation | undefined): a is Animation => !!a && a.type !== 'none';

function text(el: TextElement): string {
  return resolvePlaceholders(el.content, props.data, { missing: 'empty' });
}

/** For the "letters" animation: words (kept together when wrapping) made of grapheme spans. */
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('id', { granularity: 'grapheme' }) : null;
function words(value: string): Array<{ space: true; text: string } | { space: false; chars: string[] }> {
  return value
    .split(/(\s+)/)
    .filter((part) => part !== '')
    .map((part) =>
      /^\s+$/.test(part)
        ? { space: true as const, text: part }
        : { space: false as const, chars: segmenter ? [...segmenter.segment(part)].map((s) => s.segment) : Array.from(part) },
    );
}

function textStyle(el: TextElement) {
  const s = el.style;
  return {
    fontFamily: `"${resolveFont(s.fontFamily, theme.value)}", serif`,
    fontSize: u(s.fontSize),
    fontWeight: s.fontWeight,
    fontStyle: s.fontStyle,
    color: color(s.color),
    textAlign: s.textAlign,
    lineHeight: Math.round(s.lineHeight * FABRIC_LINE_HEIGHT_FACTOR * 1000) / 1000,
    letterSpacing: u(s.letterSpacing),
    textTransform: s.textTransform,
  };
}

function shapeStyle(el: ShapeElement) {
  if (el.shape === 'line') {
    const thickness = Math.max(1, el.stroke?.width ?? el.height);
    return {
      left: '0',
      right: '0',
      top: '50%',
      height: u(thickness),
      transform: 'translateY(-50%)',
      backgroundColor: color(el.stroke?.color ?? el.fill ?? '$text'),
    };
  }
  // Like the canvas, the stroke is centred on the outline (half inside, half outside).
  const stroke = el.stroke && el.stroke.width > 0 ? el.stroke : undefined;
  const half = stroke ? u(stroke.width / 2) : '0';
  const radius = el.shape === 'ellipse' ? '50%' : u(Math.min(el.borderRadius, el.width / 2, el.height / 2));
  return {
    inset: stroke ? `calc(-1 * ${half})` : '0',
    backgroundColor: color(el.fill) ?? 'transparent',
    border: stroke ? `${u(stroke.width)} ${stroke.style} ${color(stroke.color)}` : undefined,
    borderRadius: radius,
  };
}

function imageSrc(el: ImageElement): string | null {
  return resolveImageSrc(el.src, props.assets, theme.value);
}

// ------------------------------------------------------------ GSAP: entrances, parallax, idle ornaments

const root = ref<HTMLElement | null>(null);
let cleanup: (() => void) | undefined;

const EASES: Record<Animation['easing'], string> = {
  linear: 'none',
  ease: 'power1.inOut',
  'ease-in': 'power2.in',
  'ease-out': 'power3.out',
  'ease-in-out': 'power2.inOut',
};

/** Starting state of each entrance (GSAP animates from it to the element's natural state). */
function fromState(type: Animation['type'], unit: number): Record<string, unknown> {
  switch (type) {
    case 'fade':
      return { opacity: 0 };
    case 'slide-up':
      return { opacity: 0, y: 6 * unit };
    case 'slide-down':
      return { opacity: 0, y: -6 * unit };
    case 'slide-left':
      return { opacity: 0, x: 6 * unit };
    case 'slide-right':
      return { opacity: 0, x: -6 * unit };
    case 'zoom-in':
      return { opacity: 0, scale: 0.85 };
    case 'zoom-out':
      return { opacity: 0, scale: 1.15 };
    case 'rotate':
      return { opacity: 0, rotation: -12, scale: 0.9 };
    case 'blur-in':
      return { opacity: 0, filter: 'blur(14px)' };
    case 'wipe-up':
      return { clipPath: 'inset(100% 0% 0% 0%)' };
    default:
      return { opacity: 0 };
  }
}

/** Lets the pre-paint guard (see InvitationView) show content once GSAP has taken over. */
function reveal() {
  document.documentElement.classList.add('inv-ready');
}

onMounted(() => {
  if (!props.paused) {
    void start();
    return;
  }
  const stop = watch(
    () => props.paused,
    (paused) => {
      if (paused) return;
      stop();
      void start();
    },
  );
});

async function start() {
  const el = root.value;
  if (!props.animate || !el) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reveal();
    return;
  }
  try {
    const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
    gsap.registerPlugin(ScrollTrigger);
    const unit = el.clientWidth / 100; // 1cqw in pixels
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('.inv-section').forEach((section) => {
        const trigger = { trigger: section, start: 'top 80%', once: true };

        section.querySelectorAll<HTMLElement>('.inv-anim[data-anim]').forEach((node) => {
          const type = node.dataset.anim as Animation['type'];
          const duration = Number(node.dataset.duration) / 1000;
          const delay = Number(node.dataset.delay) / 1000;
          const ease = EASES[(node.dataset.easing as Animation['easing']) ?? 'ease-out'];
          if (type === 'letters') {
            const chars = node.querySelectorAll('.inv-char');
            gsap.from(chars.length ? chars : node, {
              opacity: 0,
              yPercent: 70,
              duration: Math.max(0.35, duration * 0.5),
              ease,
              delay,
              stagger: chars.length ? Math.min(0.08, (duration * 0.5) / chars.length) : 0,
              scrollTrigger: trigger,
            });
          } else {
            gsap.from(node, { ...fromState(type, unit), duration, delay, ease, scrollTrigger: trigger });
          }
        });

        section.querySelectorAll<HTMLElement>('.inv-par[data-parallax]').forEach((node) => {
          // Positive values lag behind the page, negative ones run ahead.
          const travel = Number(node.dataset.parallax) * section.offsetHeight * 0.25;
          gsap.fromTo(
            node,
            { y: -travel },
            { y: travel, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } },
          );
        });

        // Built-in ornaments keep swaying while the guest scrolls; loops pause off-screen.
        const box = section.getBoundingClientRect();
        const idle = [...section.querySelectorAll<HTMLElement>('.inv-el[data-ornament]')].flatMap((node) => {
          const img = node.querySelector('.inv-img');
          return img && !isStillOrnament(node.dataset.ornament) ? idleOrnament(gsap, node, img, box, unit) : [];
        });
        if (idle.length) {
          ScrollTrigger.create({
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            onToggle: (self) => idle.forEach((t) => t.paused(!self.isActive)),
          });
        }
      });
    }, el);
    cleanup = () => ctx.revert();
  } finally {
    reveal();
  }
}
onBeforeUnmount(() => cleanup?.());

/**
 * Background videos play only while their section is on screen (battery, data, and phones limit
 * how many videos may play at once). Thumbnails (animate=false) never play.
 */
let videoObserver: IntersectionObserver | undefined;
function watchVideos() {
  videoObserver?.disconnect();
  if (!props.animate || !root.value || typeof IntersectionObserver === 'undefined') return;
  const videos = [...root.value.querySelectorAll<HTMLVideoElement>('.inv-bg-video')];
  if (!videos.length) return;
  videoObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) void v.play().catch(() => undefined);
        else v.pause();
      }
    },
    { threshold: 0.15 },
  );
  videos.forEach((v) => videoObserver!.observe(v));
}
onMounted(() => nextTick(watchVideos));
watch(() => sections.value.map((s) => s.background.video ?? '').join('|'), () => nextTick(watchVideos));
onBeforeUnmount(() => videoObserver?.disconnect());
</script>

<template>
  <div ref="root" class="inv-root" :data-animate="animate ? '' : undefined" :data-slides="slides ? '' : undefined">
    <section
      v-for="section in sections"
      :key="section.id"
      class="inv-section"
      :data-kind="section.kind"
      :data-section="section.id"
      :style="sectionStyle(section)"
    >
      <video
        v-if="videoOf(section)"
        class="inv-bg-video"
        :src="videoOf(section)!"
        :poster="resolveAssetUrl(section.background.image, assets) ?? undefined"
        muted
        loop
        playsinline
        disablepictureinpicture
        :preload="animate ? 'auto' : 'metadata'"
        aria-hidden="true"
      />
      <div
        v-if="section.background.overlay"
        class="inv-overlay"
        :style="{ backgroundColor: color(section.background.overlay.color), opacity: section.background.overlay.opacity }"
        aria-hidden="true"
      />
      <div class="inv-box" :style="{ height: u(section.height) }">
        <div
          v-for="el in section.elements"
          :key="el.id"
          class="inv-el"
          :data-type="el.type"
          :data-ornament="el.type === 'image' ? (ornamentIdOf(el.src) ?? undefined) : undefined"
          :style="boxStyle(el)"
        >
          <div class="inv-par" :data-parallax="animate && el.parallax ? el.parallax : undefined">
            <div class="inv-rot" :style="rotStyle(el)">
              <div
                class="inv-anim"
                :data-anim="animate && animated(el.animation) ? el.animation.type : undefined"
                :data-duration="el.animation?.duration"
                :data-delay="el.animation?.delay"
                :data-easing="el.animation?.easing"
              >
                <p v-if="el.type === 'text'" class="inv-text" :style="textStyle(el)">
                  <template v-if="animate && el.animation?.type === 'letters'">
                    <template v-for="(part, i) in words(text(el))" :key="i">
                      <template v-if="part.space">{{ part.text }}</template>
                      <span v-else class="inv-word"><span v-for="(ch, j) in part.chars" :key="j" class="inv-char">{{ ch }}</span></span>
                    </template>
                  </template>
                  <template v-else>{{ text(el) }}</template>
                </p>
                <img
                  v-else-if="el.type === 'image' && imageSrc(el)"
                  class="inv-img"
                  :src="imageSrc(el)!"
                  :alt="el.alt"
                  loading="lazy"
                  decoding="async"
                  :style="{ objectFit: el.fit, borderRadius: u(Math.min(el.borderRadius, el.width / 2, el.height / 2)) }"
                />
                <div v-else-if="el.type === 'shape'" class="inv-shape" :style="shapeStyle(el)" aria-hidden="true" />
                <InvitationWidget
                  v-else-if="el.type === 'widget'"
                  :el="el"
                  :theme="theme"
                  :canvas-width="width"
                  :wedding="wedding"
                  :assets="assets"
                  :interactive="animate"
                  :guest-name="guestName"
                  :guest-link="guestLink"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style>
.inv-root {
  container-type: inline-size;
  width: 100%;
}
.inv-section {
  position: relative;
  overflow: hidden;
}
.inv-overlay {
  position: absolute;
  inset: 0;
}
.inv-bg-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}
/* The section's design, at its own height; in slides mode centred in a screen-tall section. */
.inv-box {
  position: relative;
  width: 100%;
}
.inv-root[data-slides] .inv-section {
  display: flex;
  align-items: center;
}
.inv-el {
  position: absolute;
}
.inv-par,
.inv-rot,
.inv-anim {
  position: absolute;
  inset: 0;
}
.inv-rot {
  transform-origin: center;
}
.inv-text {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: normal;
}
.inv-word {
  display: inline-block;
  white-space: nowrap;
}
.inv-char {
  display: inline-block;
}
.inv-img {
  display: block;
  width: 100%;
  height: 100%;
}
.inv-shape {
  position: absolute;
  box-sizing: border-box;
}
/*
 * Pre-paint guard: InvitationView marks <html> with .inv-js before the first paint (when motion is
 * allowed), so animated elements do not flash before GSAP sets their starting state. .inv-ready
 * (added by GSAP setup, or by a timeout if it never loads) lifts the guard.
 */
.inv-js:not(.inv-ready) .inv-root[data-animate] .inv-anim[data-anim] {
  visibility: hidden;
}
</style>
