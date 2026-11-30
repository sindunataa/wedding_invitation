<script setup lang="ts">
import {
  type ColorValue,
  cqw,
  type DesignDocument,
  type DesignElement,
  type DesignSection,
  elementBoxStyle,
  type ImageElement,
  type PlaceholderData,
  resolveColor,
  resolveFont,
  resolvePlaceholders,
  type ShapeElement,
  type TextElement,
  visibleSections,
} from '@wedding/design-schema';

/**
 * Draws a Design JSON document as plain HTML/CSS (no canvas): the public invitation and the
 * preview. Every length is in `cqw` of the invitation column, so the layout matches the editor at
 * any screen width.
 */
const props = defineProps<{ document: DesignDocument; data: PlaceholderData }>();

/** Fabric's line height is fontSize × lineHeight × 1.13; CSS needs the same factor to match. */
const FABRIC_LINE_HEIGHT_FACTOR = 1.13;

const width = computed(() => props.document.canvas.width);
const theme = computed(() => props.document.theme);
const sections = computed(() => visibleSections(props.document));
const u = (units: number) => cqw(units, width.value);
const color = (value: ColorValue | undefined) => (value ? resolveColor(value, theme.value) : undefined);

function sectionStyle(section: DesignSection) {
  const bg = section.background;
  return {
    height: u(section.height),
    backgroundColor: color(bg.color) ?? theme.value.colors.background,
    backgroundImage: bg.image?.startsWith('https://') ? `url("${bg.image}")` : undefined,
    backgroundSize: bg.imageFit === 'repeat' ? 'auto' : bg.imageFit,
    backgroundRepeat: bg.imageFit === 'repeat' ? 'repeat' : 'no-repeat',
    backgroundPosition: 'center',
  };
}

function boxStyle(el: DesignElement) {
  return { ...elementBoxStyle(el, width.value), opacity: el.opacity };
}

function animationVars(el: DesignElement) {
  const a = el.animation;
  if (!a || a.type === 'none') return undefined;
  return {
    '--inv-duration': `${a.duration}ms`,
    '--inv-delay': `${a.delay}ms`,
    '--inv-easing': a.easing,
  };
}

function text(el: TextElement): string {
  return resolvePlaceholders(el.content, props.data, { missing: 'empty' });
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
  // Uploaded assets ("asset:<id>") are served once asset storage exists (Phase 7).
  return el.src.startsWith('https://') ? el.src : null;
}

// ------------------------------------------------------------ entrance animations

const root = ref<HTMLElement | null>(null);
const animate = ref(false);
let observer: IntersectionObserver | undefined;

onMounted(() => {
  if (!root.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer?.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.15 },
  );
  root.value.querySelectorAll('.inv-section').forEach((el) => observer!.observe(el));
  animate.value = true;
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="root" class="inv-root" :class="{ 'inv-animate': animate }">
    <section
      v-for="section in sections"
      :key="section.id"
      class="inv-section"
      :data-kind="section.kind"
      :style="sectionStyle(section)"
    >
      <div
        v-if="section.background.overlay"
        class="inv-overlay"
        :style="{ backgroundColor: color(section.background.overlay.color), opacity: section.background.overlay.opacity }"
        aria-hidden="true"
      />
      <div v-for="el in section.elements" :key="el.id" class="inv-el" :style="boxStyle(el)">
        <div class="inv-anim" :data-anim="el.animation?.type" :style="animationVars(el)">
          <p v-if="el.type === 'text'" class="inv-text" :style="textStyle(el)">{{ text(el) }}</p>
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
.inv-el {
  position: absolute;
  transform-origin: center;
}
.inv-anim {
  position: absolute;
  inset: 0;
}
.inv-text {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: normal;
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

/* Entrance animations: hidden until the section scrolls into view (only once JS is running). */
.inv-animate .inv-anim[data-anim]:not([data-anim='none']) {
  opacity: 0;
  transition:
    opacity var(--inv-duration, 800ms) var(--inv-easing, ease-out) var(--inv-delay, 0ms),
    transform var(--inv-duration, 800ms) var(--inv-easing, ease-out) var(--inv-delay, 0ms);
}
.inv-animate .inv-anim[data-anim='slide-up'] {
  transform: translateY(6cqw);
}
.inv-animate .inv-anim[data-anim='slide-down'] {
  transform: translateY(-6cqw);
}
.inv-animate .inv-anim[data-anim='slide-left'] {
  transform: translateX(6cqw);
}
.inv-animate .inv-anim[data-anim='slide-right'] {
  transform: translateX(-6cqw);
}
.inv-animate .inv-anim[data-anim='zoom-in'] {
  transform: scale(0.85);
}
.inv-animate .inv-anim[data-anim='zoom-out'] {
  transform: scale(1.15);
}
.inv-animate .inv-anim[data-anim='rotate'] {
  transform: rotate(-12deg) scale(0.9);
}
.inv-animate .is-visible .inv-anim[data-anim] {
  opacity: 1;
  transform: none;
}
</style>
