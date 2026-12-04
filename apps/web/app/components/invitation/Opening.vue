<script setup lang="ts">
import { type DesignDocument, type PlaceholderData, resolveColor, visibleSections } from '@wedding/design-schema';
import type { AssetUrlMap } from '@wedding/types';

/**
 * The opening screen: the cover section full-screen with a button that opens the invitation.
 * While it waits, ornaments drift and butterflies flutter; opening sends the ornaments flying
 * outwards (larger ones further, like parallax layers) while the cover zooms past the viewer.
 *
 * Emits `open` as soon as the button is pressed (the invitation starts its own entrance) and
 * `done` once the screen has faded away.
 */
const props = defineProps<{
  document: DesignDocument;
  data: PlaceholderData;
  assets: AssetUrlMap;
  buttonText: string;
  /** Full-screen desktop layout: the cover fills the screen (as tall as it, backdrops to the edges). */
  full?: boolean;
}>();
const emit = defineEmits<{ open: []; done: [] }>();

const cover = computed(() => visibleSections(props.document)[0]);
/** The cover alone, without widgets (no music button or forms on the opening screen). */
const coverDoc = computed<DesignDocument | null>(() =>
  cover.value
    ? { ...props.document, sections: [{ ...cover.value, elements: cover.value.elements.filter((e) => e.type !== 'widget') }] }
    : null,
);
const ratio = computed(() => (cover.value?.height ?? 1920) / props.document.canvas.width);
const theme = computed(() => props.document.theme);
const backdrop = computed(() => resolveColor(cover.value?.background.color ?? '$background', theme.value));
const stageStyle = computed(() => ({
  width: `min(100vw, ${props.full ? '' : '480px, '}calc(100vh / ${ratio.value}), calc(100svh / ${ratio.value}))`,
}));
const buttonStyle = computed(() => ({
  backgroundColor: theme.value.colors.primary,
  color: theme.value.colors.background,
  fontFamily: `"${theme.value.fonts.heading}", serif`,
}));

const gate = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const opening = ref(false);

type Gsap = typeof import('gsap').gsap;
let gsap: Gsap | null = null;
let ctx: ReturnType<Gsap['context']> | null = null;

function parts() {
  const els = [...(stage.value?.querySelectorAll<HTMLElement>('.inv-el') ?? [])];
  return {
    texts: els.filter((e) => e.dataset.type === 'text'),
    ornaments: els.filter((e) => e.dataset.type === 'image' || e.dataset.type === 'shape'),
  };
}

function lock(on: boolean) {
  document.documentElement.classList.toggle('inv-gate-lock', on);
}

onMounted(async () => {
  lock(true);
  window.scrollTo(0, 0);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !stage.value) return;
  try {
    gsap = (await import('gsap')).gsap;
  } catch {
    return;
  }
  // The guest may have opened the invitation (and this screen gone away) while GSAP was loading.
  if (!stage.value || opening.value) return;
  const g = gsap;
  const box = stage.value.getBoundingClientRect();
  const unit = box.width / 100;
  ctx = g.context(() => {
    const { texts, ornaments } = parts();
    // Arrival: ornaments drift in from the edges, then the words, then the button.
    ornaments.forEach((el, i) => {
      const p = placeIn(el, box);
      g.from(el.querySelector('.inv-par'), {
        opacity: 0,
        x: p.dx * unit * 8,
        y: p.dy * unit * 8,
        scale: 0.92,
        duration: 1.6,
        delay: 0.05 * i,
        ease: 'power3.out',
      });
      // Idle: a slow sway, smaller for big pieces (backgrounds barely move).
      const anim = el.querySelector('.inv-anim');
      if (anim) idleOrnament(g, el, anim, box, unit);
    });
    g.from(texts, { opacity: 0, y: unit * 3, duration: 1.2, stagger: 0.12, delay: 0.4, ease: 'power3.out' });
    if (button.value) {
      g.from(button.value, { opacity: 0, y: unit * 4, duration: 0.9, delay: 1.1, ease: 'back.out(1.6)' });
    }
  }, gate.value ?? undefined);
});

onBeforeUnmount(() => {
  ctx?.revert();
  lock(false);
});

function finish() {
  lock(false);
  emit('done');
}

function open() {
  if (opening.value) return;
  opening.value = true;
  emit('open');
  const g = gsap;
  if (!g || !stage.value || !gate.value) {
    finish();
    return;
  }
  ctx?.revert(); // stop the idle loops (and drop their offsets) before flying off
  const box = stage.value.getBoundingClientRect();
  const { texts, ornaments } = parts();
  const tl = g.timeline({ onComplete: finish });
  if (button.value) tl.to(button.value, { scale: 0.9, opacity: 0, duration: 0.35, ease: 'power2.in' }, 0);
  tl.to(texts, { opacity: 0, y: -box.width * 0.04, duration: 0.6, stagger: 0.04, ease: 'power2.in' }, 0.05);
  for (const el of ornaments) {
    const p = placeIn(el, box);
    const length = Math.hypot(p.dx, p.dy);
    const par = el.querySelector('.inv-par');
    if (length < 0.12 || p.share > 0.5) {
      // Centred or full-size pieces (glows, patterns): grow and fade instead of flying.
      tl.to(par, { scale: 1.4, opacity: 0, duration: 1.3, ease: 'power2.in' }, 0.1);
      continue;
    }
    // Nearer layers (bigger pieces) travel further, like parallax.
    const depth = 0.7 + p.share * 4;
    tl.to(
      par,
      {
        x: (p.dx / length) * box.width * depth,
        y: (p.dy / length) * box.height * 0.6 * depth,
        rotation: p.dx * 14,
        scale: 1.15 + p.share,
        opacity: 0,
        duration: 1.35,
        ease: 'power3.in',
      },
      0.1 + Math.random() * 0.12,
    );
  }
  tl.to(stage.value, { scale: 1.3, duration: 1.6, ease: 'power2.inOut' }, 0.15);
  tl.to(gate.value, { opacity: 0, duration: 0.7, ease: 'power1.out' }, 1.05);
}
</script>

<template>
  <div
    ref="gate"
    class="inv-gate"
    :style="{ backgroundColor: backdrop }"
    role="dialog"
    aria-modal="true"
    :aria-label="buttonText"
  >
    <div ref="stage" class="inv-gate-stage" :style="stageStyle">
      <InvitationRenderer
        v-if="coverDoc"
        :document="coverDoc"
        :data="data"
        :assets="assets"
        :animate="false"
        :videos="true"
        :bleed="full"
      />
      <button ref="button" type="button" class="inv-gate-button" :style="buttonStyle" :disabled="opening" @click="open">
        <svg viewBox="0 0 24 24" aria-hidden="true" class="inv-gate-icon">
          <path d="M3 6.5h18v11H3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
          <path d="M3.5 7l8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
        </svg>
        {{ buttonText }}
      </button>
    </div>
  </div>
</template>

<style>
.inv-gate-lock,
.inv-gate-lock body {
  overflow: hidden;
}
.inv-gate {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.inv-gate-stage {
  position: relative;
  transform-origin: 50% 45%;
}
.inv-gate-button {
  position: absolute;
  left: 50%;
  bottom: 8%;
  translate: -50% 0;
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  padding: 0.8em 1.6em;
  border-radius: 999px;
  font-size: clamp(14px, 3.8vw, 17px);
  letter-spacing: 0.06em;
  white-space: nowrap;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
  cursor: pointer;
  animation: inv-gate-pulse 2.4s ease-in-out 2s infinite;
}
.inv-gate-button:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 3px;
}
.inv-gate-icon {
  width: 1.2em;
  height: 1.2em;
}
@keyframes inv-gate-pulse {
  0%,
  100% {
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.18), 0 0 0 0 rgb(255 255 255 / 0.45);
  }
  50% {
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.18), 0 0 0 12px rgb(255 255 255 / 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .inv-gate-button {
    animation: none;
  }
}
</style>
