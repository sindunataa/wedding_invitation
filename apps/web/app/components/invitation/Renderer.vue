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
    /**
     * Sideways mode: laid out like slides, but the sections sit side by side and scrolling down
     * moves them in from the right (a tall section scrolls down first). Falls back to plain
     * scrolling for reduced-motion visitors, thumbnails, or when GSAP fails to load.
     */
    horizontal?: boolean;
    /**
     * Full-screen desktop layout: from 960 px, section backgrounds and elements marked `bleed`
     * reach the screen edges. The column itself must sit in the middle of the screen.
     */
    bleed?: boolean;
    /** Play videos (backgrounds, videos in photo slots); defaults to `animate`. */
    videos?: boolean;
  }>(),
  {
    assets: () => ({}),
    wedding: undefined,
    guestLink: undefined,
    animate: true,
    paused: false,
    slides: false,
    horizontal: false,
    bleed: false,
    videos: undefined,
  },
);
const playVideos = computed(() => props.videos ?? props.animate);

/** Sections fill the screen with their design centred (slides and sideways modes). */
const screenFit = computed(() => props.slides || props.horizontal);
/** Sideways mode is live (turned off when it cannot run, see start()). */
const sideways = ref(props.horizontal && props.animate);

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
    ...(screenFit.value ? { minHeight: '100svh' } : { height: u(section.height) }),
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
  // Full-screen layout: the margins kept from the screen edges (see .inv-el--bleed).
  ...(props.bleed && el.bleed ? { '--bleed-l': u(el.x), '--bleed-r': u(width.value - el.x - el.width) } : {}),
});

/** The section's colour and image again, on a layer as wide as the screen (full-screen layout). */
function bleedStyle(section: DesignSection) {
  const { backgroundColor, backgroundImage, backgroundSize, backgroundRepeat, backgroundPosition } = sectionStyle(section);
  return { backgroundColor, backgroundImage, backgroundSize, backgroundRepeat, backgroundPosition };
}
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

/** A photo slot filled with an uploaded video: it plays muted and looping like a moving photo. */
function videoSrc(el: ImageElement): string | null {
  const asset = el.src.startsWith('asset:') ? props.assets[el.src.slice('asset:'.length)] : undefined;
  return asset?.kind === 'video' ? asset.url : null;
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

type Gsap = typeof import('gsap').gsap;
type ScrollTriggerApi = typeof import('gsap/ScrollTrigger').ScrollTrigger;

/**
 * Sideways mode: one scrubbed timeline turns the page's downward scroll into the row moving left.
 * Every step lasts as many pixels of scroll as it moves, so section i is fully on screen once the
 * page has scrolled `enters[i]` past the runway's top; a section taller than the screen then
 * scrolls up by `downs[i]` before the next one comes in.
 */
const track = { width: 0, height: 0, enters: [] as number[], downs: [] as number[] };
let trackCtx: ReturnType<Gsap['context']> | undefined;
/**
 * Where the page may come to rest, as invisible boxes in the runway for the browser's own scroll
 * snapping: one screen tall at every stop, and as tall as the scroll through a tall section (the
 * page moves freely while such a box covers the screen). Native snapping follows the finger and
 * the wheel's momentum, which feels much smoother on phones than snapping in script afterwards.
 */
const snaps = ref<Array<{ top: number; height: number }>>([]);
function snapping(on: boolean) {
  document.documentElement.classList.toggle('inv-sideways', on);
  if (!on) snaps.value = [];
}

function buildTrack(gsap: Gsap, ScrollTrigger: ScrollTriggerApi, el: HTMLElement) {
  trackCtx?.revert();
  const runway = el.querySelector<HTMLElement>('.inv-hscroll')!;
  const row = el.querySelector<HTMLElement>('.inv-htrack')!;
  const sectionEls = [...row.querySelectorAll<HTMLElement>(':scope > .inv-section')];
  const width = el.clientWidth;
  const height = el.querySelector<HTMLElement>('.inv-hview')!.clientHeight;
  const enters: number[] = [];
  const downs: number[] = [];
  /** Where scrolling may come to rest: sections fully in view, and the bottom of tall ones. */
  const stops = [0];
  /** Scroll ranges inside tall sections, where the guest may stop anywhere. */
  const free: Array<[number, number]> = [];
  let at = 0;
  trackCtx = gsap.context(() => {
    const timeline = gsap.timeline({ defaults: { ease: 'none' } });
    sectionEls.forEach((section, i) => {
      if (i > 0) {
        timeline.to(row, { x: -i * width, duration: width }, at);
        at += width;
        stops.push(at);
      }
      enters.push(at);
      const down = Math.max(0, section.offsetHeight - height);
      downs.push(down);
      if (down > 1) {
        timeline.to(section, { y: -down, duration: down }, at);
        free.push([at, at + down]);
        at += down;
        stops.push(at);
      }
    });
    runway.style.height = `${at + height}px`;
    snaps.value = [
      ...stops.map((top) => ({ top, height })),
      ...free.map(([a, b]) => ({ top: a, height: b - a + height })),
    ];
    if (at <= 0) return;
    const total = at;
    // For the floating menu: the page scroll that brings each section into view.
    const mark = (start: number) => sectionEls.forEach((s, i) => (s.dataset.scrollAt = String(Math.round(start + (enters[i] ?? 0)))));
    const trigger = ScrollTrigger.create({
      trigger: runway,
      start: 'top top',
      end: `+=${total}`,
      animation: timeline,
      // The row follows the scroll exactly; the browser does the easing and the snapping (snaps).
      scrub: true,
      onRefresh: (self) => mark(self.start),
    });
    mark(trigger.start);
  }, el);
  Object.assign(track, { width, height, enters, downs });
}

async function start() {
  const el = root.value;
  if (!props.animate || !el) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    sideways.value = false;
    reveal();
    return;
  }
  try {
    const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
    // The page may have moved on (or hot-reloaded) while GSAP was loading.
    if (!el.isConnected) return;
    gsap.registerPlugin(ScrollTrigger);
    // Phones show and hide their address bar while scrolling; that is no reason to re-measure.
    ScrollTrigger.config({ ignoreMobileResize: true });
    const unit = el.clientWidth / 100; // 1cqw in pixels
    const side = sideways.value;
    const runway = el.querySelector<HTMLElement>('.inv-hscroll')!;
    if (side) {
      buildTrack(gsap, ScrollTrigger, el);
      snapping(true);
    }
    /** Sideways mode: page scroll (from the runway's top) where section i is `lead` px from fully in. */
    const sideAt = (i: number, lead: number) => `top+=${Math.round((track.enters[i] ?? 0) - lead)} top`;
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('.inv-section').forEach((section, i) => {
        const trigger = side
          ? { trigger: runway, start: () => (i === 0 ? 'top 80%' : sideAt(i, track.width * 0.3)), once: true }
          : { trigger: section, start: 'top 80%', once: true };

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
          } else if (type === 'marquee') {
            // The running itself is a CSS loop; its duration is one pass, so the entrance is a plain fade.
            gsap.from(node, { opacity: 0, duration: 1.2, delay, ease, scrollTrigger: trigger });
          } else {
            gsap.from(node, { ...fromState(type, unit), duration, delay, ease, scrollTrigger: trigger });
          }
        });

        // Parallax follows vertical scrolling, which sideways mode does not have.
        if (!side) {
          section.querySelectorAll<HTMLElement>('.inv-par[data-parallax]').forEach((node) => {
            // Positive values lag behind the page, negative ones run ahead.
            const travel = Number(node.dataset.parallax) * section.offsetHeight * 0.25;
            gsap.fromTo(
              node,
              { y: -travel },
              { y: travel, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } },
            );
          });
        }

        // Built-in ornaments keep swaying while the guest scrolls; loops pause off-screen.
        const box = section.getBoundingClientRect();
        const idle = [...section.querySelectorAll<HTMLElement>('.inv-el[data-ornament]')].flatMap((node) => {
          const img = node.querySelector('.inv-img');
          return img && !isStillOrnament(node.dataset.ornament) ? idleOrnament(gsap, node, img, box, unit) : [];
        });
        if (idle.length) {
          ScrollTrigger.create({
            ...(side
              ? {
                  trigger: runway,
                  start: () => (i === 0 ? 'top bottom' : sideAt(i, track.width)),
                  end: () => sideAt(i, -(track.downs[i] ?? 0) - track.width),
                }
              : { trigger: section, start: 'top bottom', end: 'bottom top' }),
            onToggle: (self) => idle.forEach((t) => t.paused(!self.isActive)),
          });
        }
      });
    }, el);

    // The opening zoom (a transform on the column) skews every trigger position until it ends.
    const onSettled = (event: TransitionEvent) => {
      if (event.propertyName === 'transform' && event.target instanceof Node && event.target.contains(el)) ScrollTrigger.refresh();
    };
    document.addEventListener('transitionend', onSettled);

    // Sideways mode measures the column: rebuild when its width or the screen height changes.
    let onResize: (() => void) | undefined;
    if (side) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      onResize = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const height = el.querySelector<HTMLElement>('.inv-hview')?.clientHeight ?? 0;
          if (el.clientWidth === track.width && height === track.height) return;
          buildTrack(gsap, ScrollTrigger, el);
          ScrollTrigger.refresh();
        }, 200);
      };
      window.addEventListener('resize', onResize);
    }
    cleanup = () => {
      ctx.revert();
      trackCtx?.revert();
      snapping(false);
      document.removeEventListener('transitionend', onSettled);
      if (onResize) window.removeEventListener('resize', onResize);
    };
  } catch (error) {
    if (!sideways.value) throw error;
    // Without GSAP the row cannot move: show the sections one under another instead.
    trackCtx?.revert();
    snapping(false);
    el.querySelector<HTMLElement>('.inv-hscroll')?.style.removeProperty('height');
    sideways.value = false;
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
  if (!playVideos.value || !root.value || typeof IntersectionObserver === 'undefined') return;
  const videos = [...root.value.querySelectorAll<HTMLVideoElement>('.inv-bg-video, .inv-el-video')];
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
watch(
  () =>
    sections.value
      .flatMap((s) => [s.background.video ?? '', ...s.elements.map((e) => (e.type === 'image' && videoSrc(e)) || '')])
      .join('|'),
  () => nextTick(watchVideos),
);
onBeforeUnmount(() => videoObserver?.disconnect());
</script>

<template>
  <div
    ref="root"
    class="inv-root"
    :data-animate="animate ? '' : undefined"
    :data-slides="screenFit ? '' : undefined"
    :data-horizontal="sideways ? '' : undefined"
    :data-bleed="bleed && !sideways ? '' : undefined"
  >
    <!-- Plain blocks except in sideways mode: a tall runway (.inv-hscroll) holding a screen-sized
         window (.inv-hview, sticky) on a row of sections (.inv-htrack). -->
    <div class="inv-hscroll">
      <i v-for="(snap, i) in snaps" :key="i" class="inv-hsnap" :style="{ top: `${snap.top}px`, height: `${snap.height}px` }" />
      <div class="inv-hview">
        <div class="inv-htrack">
          <section
            v-for="section in sections"
            :key="section.id"
            class="inv-section"
            :data-kind="section.kind"
            :data-section="section.id"
            :style="sectionStyle(section)"
          >
            <div v-if="bleed" class="inv-bleed-bg" :style="bleedStyle(section)" aria-hidden="true" />
            <video
              v-if="videoOf(section)"
              class="inv-bg-video"
              :src="videoOf(section)!"
              :poster="resolveAssetUrl(section.background.image, assets) ?? undefined"
              muted
              loop
              playsinline
              disablepictureinpicture
              :preload="playVideos ? 'auto' : 'metadata'"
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
                :class="{ 'inv-el--bleed': bleed && el.bleed }"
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
                      <p
                        v-if="el.type === 'text' && el.animation?.type === 'marquee'"
                        class="inv-text inv-marquee"
                        :style="textStyle(el)"
                        :aria-label="text(el)"
                      >
                        <span class="inv-marquee__track" :style="{ animationDuration: `${el.animation.duration}ms` }" aria-hidden="true">
                          <span v-for="n in 4" :key="n">{{ text(el) }}</span>
                        </span>
                      </p>
                      <p v-else-if="el.type === 'text'" class="inv-text" :style="textStyle(el)">
                        <template v-if="animate && el.animation?.type === 'letters'">
                          <template v-for="(part, i) in words(text(el))" :key="i">
                            <template v-if="part.space">{{ part.text }}</template>
                            <span v-else class="inv-word"><span v-for="(ch, j) in part.chars" :key="j" class="inv-char">{{ ch }}</span></span>
                          </template>
                        </template>
                        <template v-else>{{ text(el) }}</template>
                      </p>
                      <video
                        v-else-if="el.type === 'image' && videoSrc(el)"
                        class="inv-img inv-el-video"
                        :src="`${videoSrc(el)}#t=0.1`"
                        muted
                        loop
                        playsinline
                        disablepictureinpicture
                        :preload="playVideos ? 'auto' : 'metadata'"
                        :aria-label="el.alt || undefined"
                        :aria-hidden="el.alt ? undefined : 'true'"
                        :style="{ objectFit: el.fit, borderRadius: u(Math.min(el.borderRadius, el.width / 2, el.height / 2)) }"
                      />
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
      </div>
    </div>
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
/*
 * Full-screen desktop layout: the column stays in the middle of the screen; the section's colour and
 * image (on .inv-bleed-bg), its video and overlay, and elements marked bleed reach the screen edges.
 * Sections still clip top and bottom. The page clips the sideways overflow (see .inv-full).
 */
.inv-bleed-bg {
  display: none;
}
@media (min-width: 960px) {
  /* 1 px overlap top and bottom, or rounding leaves hairline gaps between sections outside the column. */
  .inv-root[data-bleed] .inv-section {
    overflow: visible;
    clip-path: inset(-1px -100vw);
  }
  .inv-root[data-bleed] .inv-bleed-bg,
  .inv-root[data-bleed] .inv-bg-video,
  .inv-root[data-bleed] .inv-overlay {
    display: block;
    position: absolute;
    top: -1px;
    bottom: -1px;
    left: calc(50% - 50vw);
    width: 100vw;
    height: auto;
  }
  .inv-root[data-bleed] .inv-el--bleed {
    left: calc(50% - 50vw + var(--bleed-l, 0px)) !important;
    width: calc(100vw - var(--bleed-l, 0px) - var(--bleed-r, 0px)) !important;
  }
}
/* The section's design, at its own height; in slides mode centred in a screen-tall section. */
.inv-box {
  position: relative;
  width: 100%;
}
/* Sideways mode (see buildTrack): the window sticks to the top while the page scrolls past the runway.
   Reduced-motion visitors keep the plain column, without a flash before scripts run. */
@media (prefers-reduced-motion: no-preference) {
  html.inv-sideways {
    scroll-snap-type: y mandatory;
  }
  .inv-root[data-horizontal] .inv-hscroll {
    position: relative;
  }
  .inv-hsnap {
    position: absolute;
    left: 0;
    width: 1px;
    pointer-events: none;
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }
  .inv-root[data-horizontal] .inv-hview {
    position: sticky;
    top: 0;
    height: 100svh;
    overflow: hidden;
  }
  .inv-root[data-horizontal] .inv-htrack {
    display: flex;
    align-items: flex-start;
    will-change: transform;
  }
  .inv-root[data-horizontal] .inv-section {
    flex: 0 0 100%;
  }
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
/* "marquee": four copies of the line in a row; moving one copy's width loops without a seam. */
.inv-marquee {
  white-space: nowrap;
  overflow-x: clip;
  overflow-clip-margin: 0;
}
.inv-marquee__track {
  display: inline-flex;
  white-space: pre;
}
.inv-marquee__track > span {
  padding-inline-end: 0.3em;
}
.inv-root[data-animate] .inv-marquee__track {
  animation: inv-marquee linear infinite;
  will-change: transform;
}
@keyframes inv-marquee {
  to {
    transform: translateX(-25%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .inv-root[data-animate] .inv-marquee__track {
    animation: none;
  }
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
