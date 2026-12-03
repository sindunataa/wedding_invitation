<script setup lang="ts">
import type { DesignSection, Theme } from '@wedding/design-schema';

/**
 * Floating menu to jump between sections. Labels come from the section's name, else its kind; the
 * section on screen is highlighted. Sits at the top left of the invitation column.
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

const open = ref(false);
const active = ref<string | null>(null);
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
onBeforeUnmount(() => observer?.disconnect());

function go(id: string) {
  open.value = false;
  const section = document.querySelector<HTMLElement>(`.inv-section[data-section="${CSS.escape(id)}"]`);
  // Sideways mode: the section is moved, not scrolled to; Renderer records the page scroll that shows it.
  const at = section?.dataset.scrollAt;
  if (at !== undefined) window.scrollTo({ top: Number(at), behavior: 'smooth' });
  else section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (open.value = false);
watch(open, (v) => (v ? window.addEventListener('keydown', onKey) : window.removeEventListener('keydown', onKey)));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

const look = computed(() => ({
  surface: props.theme.colors.surface,
  text: props.theme.colors.text,
  accent: props.theme.colors.primary,
  heading: `"${props.theme.fonts.heading}", serif`,
}));
</script>

<template>
  <div class="inv-nav">
    <button
      type="button"
      class="inv-nav__toggle"
      :aria-expanded="open"
      aria-controls="inv-nav-list"
      :aria-label="open ? 'Tutup menu' : 'Buka menu'"
      @click="open = !open"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path v-if="!open" d="M5 7h14M5 12h14M5 17h14" />
        <path v-else d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
    <Transition name="inv-nav">
      <nav v-if="open" id="inv-nav-list" class="inv-nav__panel" :style="{ background: look.surface, color: look.text }" aria-label="Bagian undangan">
        <ul>
          <li v-for="item in items" :key="item.id">
            <button
              type="button"
              :class="{ 'is-active': item.id === active }"
              :style="{ fontFamily: look.heading, ...(item.id === active ? { color: look.accent } : {}) }"
              @click="go(item.id)"
            >
              {{ item.label }}
            </button>
          </li>
        </ul>
      </nav>
    </Transition>
  </div>
</template>

<style>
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
  stroke-width: 1.8;
  stroke-linecap: round;
}
.inv-nav__toggle:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.inv-nav__panel {
  position: absolute;
  top: 54px;
  left: 0;
  width: min(260px, calc(100vw - 24px));
  max-height: min(70vh, 560px);
  overflow-y: auto;
  border-radius: 16px;
  padding: 8px;
  box-shadow: 0 16px 40px rgb(0 0 0 / 0.3);
}
.inv-nav__panel ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.inv-nav__panel button {
  display: block;
  width: 100%;
  border: 0;
  border-radius: 10px;
  padding: 10px 12px;
  background: transparent;
  color: inherit;
  font-size: 16px;
  text-align: left;
  cursor: pointer;
}
.inv-nav__panel button:hover,
.inv-nav__panel button.is-active {
  background: rgb(127 127 127 / 0.12);
}
.inv-nav-enter-active,
.inv-nav-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.inv-nav-enter-from,
.inv-nav-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
