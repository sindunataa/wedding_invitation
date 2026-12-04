<script setup lang="ts">
import type { DesignSection, Theme } from '@wedding/design-schema';

/**
 * Menu to jump between sections: a round button at the top left of the invitation opens a full-screen
 * index in the invitation's own colours and heading font, big numbered lines like a magazine's
 * contents page. Labels come from the section's name, else its kind; the section on screen is marked.
 */
const props = defineProps<{ sections: DesignSection[]; theme: Theme }>();

const LABELS: Record<DesignSection['kind'], string> = {
  cover: 'Sampul',
  opening: 'Pembuka',
  couple: 'Mempelai',
  event: 'Acara',
  countdown: 'Hitung Mundur',
  story: 'Kisah Kami',
  gallery: 'Galeri',
  rsvp: 'Konfirmasi Kehadiran',
  wishes: 'Ucapan & Doa',
  gift: 'Amplop Digital',
  closing: 'Penutup',
  custom: 'Lainnya',
};
const items = computed(() => props.sections.map((s) => ({ id: s.id, label: s.name?.trim() || LABELS[s.kind] })));
const pad = (n: number) => String(n).padStart(2, '0');

const open = ref(false);
const active = ref<string | null>(null);
const toggle = ref<HTMLButtonElement | null>(null);
const close = ref<HTMLButtonElement | null>(null);
let observer: IntersectionObserver | undefined;

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) active.value = (e.target as HTMLElement).dataset.section ?? null;
    },
    { rootMargin: '-45% 0px -45% 0px' },
  );
  document.querySelectorAll<HTMLElement>('.inv-section[data-section]').forEach((el) => observer!.observe(el));
});

/** The page under the menu stays put while it is open. */
function lock(on: boolean) {
  document.documentElement.classList.toggle('inv-nav-lock', on);
}

function go(id: string) {
  lock(false);
  open.value = false;
  const section = document.querySelector<HTMLElement>(`.inv-section[data-section="${CSS.escape(id)}"]`);
  // Sideways mode: the section is moved, not scrolled to; Renderer records the page scroll that shows it.
  const at = section?.dataset.scrollAt;
  if (at !== undefined) window.scrollTo({ top: Number(at), behavior: 'smooth' });
  else section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (open.value = false);
watch(open, (v) => {
  lock(v);
  if (v) {
    window.addEventListener('keydown', onKey);
    nextTick(() => close.value?.focus());
  } else {
    window.removeEventListener('keydown', onKey);
    nextTick(() => toggle.value?.focus({ preventScroll: true }));
  }
});
onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener('keydown', onKey);
  lock(false);
});

const look = computed(() => ({
  background: props.theme.colors.background,
  text: props.theme.colors.text,
  muted: props.theme.colors.muted,
  accent: props.theme.colors.primary,
  heading: `"${props.theme.fonts.heading}", serif`,
  body: `"${props.theme.fonts.body}", sans-serif`,
}));
</script>

<template>
  <div class="inv-nav">
    <button
      v-show="!open"
      ref="toggle"
      type="button"
      class="inv-nav__toggle"
      :aria-expanded="open"
      aria-controls="inv-nav-screen"
      aria-label="Buka menu"
      @click="open = true"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h9" /></svg>
    </button>
    <Teleport to="body">
      <Transition name="inv-nav">
        <div
          v-if="open"
          id="inv-nav-screen"
          class="inv-nav__screen"
          role="dialog"
          aria-modal="true"
          aria-label="Menu undangan"
          :style="{ background: look.background, color: look.text, fontFamily: look.body, '--nav-accent': look.accent, '--nav-muted': look.muted }"
        >
          <div class="inv-nav__inner">
            <header class="inv-nav__head">
              <p>Jelajahi undangan</p>
              <button ref="close" type="button" class="inv-nav__close" @click="open = false">
                <span>Tutup</span>
                <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></i>
              </button>
            </header>
            <nav aria-label="Bagian undangan">
              <ol class="inv-nav__list">
                <li v-for="(item, i) in items" :key="item.id" :style="{ '--i': i }">
                  <button
                    type="button"
                    :class="{ 'is-active': item.id === active }"
                    :aria-current="item.id === active ? 'true' : undefined"
                    @click="go(item.id)"
                  >
                    <small>{{ pad(i + 1) }}</small>
                    <span :style="{ fontFamily: look.heading }">{{ item.label }}</span>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </button>
                </li>
              </ol>
            </nav>
            <footer class="inv-nav__foot">
              <p>Terima kasih sudah menjadi bagian cerita kami</p>
              <p>{{ pad(items.length) }} bagian</p>
            </footer>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style>
.inv-nav-lock,
.inv-nav-lock body {
  overflow: hidden;
}
.inv-nav {
  position: fixed;
  top: 14px;
  left: max(12px, calc(50vw - 240px + 12px));
  z-index: 45;
}
.inv-split .inv-nav {
  left: max(12px, calc(100vw - 480px + 12px));
}
@media (max-width: 959px) {
  .inv-split .inv-nav {
    left: max(12px, calc(50vw - 240px + 12px));
  }
}
/* Full-screen layout: at the screen's top right, like a site menu. */
@media (min-width: 960px) {
  .inv-full .inv-nav {
    top: 24px;
    left: auto;
    right: 28px;
  }
}
.inv-nav__toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid rgb(255 255 255 / 0.35);
  border-radius: 50%;
  background: rgb(0 0 0 / 0.35);
  color: #fff;
  cursor: pointer;
  backdrop-filter: blur(8px);
}
.inv-nav__toggle svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}
.inv-nav__toggle:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}

/* ---- the full-screen index */
.inv-nav__screen {
  position: fixed;
  inset: 0;
  z-index: 80;
  overflow-y: auto;
  overscroll-behavior: contain;
  --nav-line: color-mix(in srgb, currentColor 18%, transparent);
}
.inv-nav__inner {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: clamp(18px, 4vw, 56px) clamp(20px, 4vw, 56px);
}
.inv-nav__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: clamp(16px, 3vw, 36px);
  border-bottom: 1px solid var(--nav-line);
}
.inv-nav__head p {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}
.inv-nav__close {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  border: 0;
  padding: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.inv-nav__close i {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid currentColor;
  border-radius: 50%;
  transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}
.inv-nav__close:focus-visible {
  outline: none;
}
.inv-nav__close:focus-visible i {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
.inv-nav__close:hover i {
  transform: rotate(90deg);
}
.inv-nav__close svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
}
.inv-nav__list {
  flex: 1;
  margin: clamp(8px, 4vh, 48px) 0;
  padding: 0;
  list-style: none;
}
.inv-nav__list li {
  border-bottom: 1px solid var(--nav-line);
  animation: inv-nav-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(0.12s + var(--i) * 0.05s);
}
.inv-nav__list button {
  display: flex;
  align-items: baseline;
  gap: clamp(16px, 4vw, 56px);
  width: 100%;
  border: 0;
  padding: clamp(10px, 2.2vh, 26px) 0;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.inv-nav__list small {
  flex: 0 0 auto;
  min-width: 2ch;
  color: var(--nav-muted);
  font-size: 12px;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}
.inv-nav__list span {
  flex: 1;
  font-size: clamp(34px, min(9vw, 8.5vh), 96px);
  line-height: 1.05;
  letter-spacing: -0.02em;
  transition:
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1),
    color 0.3s ease;
}
.inv-nav__list button svg {
  flex: 0 0 auto;
  align-self: center;
  width: clamp(22px, 3vw, 36px);
  height: clamp(22px, 3vw, 36px);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0;
  transform: translateX(-12px);
  transition:
    opacity 0.3s ease,
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}
.inv-nav__list button:hover span,
.inv-nav__list button:focus-visible span {
  transform: translateX(0.12em);
}
.inv-nav__list button:hover svg,
.inv-nav__list button:focus-visible svg,
.inv-nav__list button.is-active svg {
  opacity: 1;
  transform: none;
}
.inv-nav__list button.is-active span,
.inv-nav__list button.is-active small {
  color: var(--nav-accent);
}
.inv-nav__list button:focus-visible {
  outline: none;
}
.inv-nav__foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 24px;
  font-size: 13px;
}
.inv-nav__foot p {
  margin: 0;
}
.inv-nav__foot p:last-child {
  color: var(--nav-muted);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
@keyframes inv-nav-rise {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
}
.inv-nav-enter-active,
.inv-nav-leave-active {
  transition:
    opacity 0.35s ease,
    clip-path 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}
.inv-nav-enter-from,
.inv-nav-leave-to {
  opacity: 0;
  clip-path: inset(0 0 100% 0);
}
@media (prefers-reduced-motion: reduce) {
  .inv-nav__list li {
    animation: none;
  }
  .inv-nav-enter-active,
  .inv-nav-leave-active {
    transition: opacity 0.2s ease;
  }
  .inv-nav-enter-from,
  .inv-nav-leave-to {
    clip-path: none;
  }
}
</style>
