<script setup lang="ts">
import { formatEventDate, type ScreenArrival, type ScreenInfoResponse, SCREEN_TOKEN } from '@wedding/types';
import { googleFontHref, ornamentUrl } from '@wedding/design-schema';

/**
 * "Layar Sapa": a TV at the venue greets each arriving guest by name, in the invitation's colours
 * and fonts. Opened from a secret link (no PIN: TVs have no keyboard), it only ever receives names.
 */
definePageMeta({ layout: false });
useSeoMeta({ title: 'Layar Sapa', robots: 'noindex, nofollow' });

const route = useRoute();
const api = useApi();
const token = String(route.params.token ?? '');

const info = ref<ScreenInfoResponse | null>(null);
const error = ref('');
const checkedIn = ref(0);
const recent = ref<ScreenArrival[]>([]);

/** Arrivals waiting their turn; each is greeted for a few seconds. */
const waiting = ref<ScreenArrival[]>([]);
const current = ref<ScreenArrival | null>(null);
const GREET_MS = 7000;
let greetTimer: ReturnType<typeof setTimeout> | undefined;

function next() {
  current.value = waiting.value.shift() ?? null;
  clearTimeout(greetTimer);
  if (current.value) greetTimer = setTimeout(next, waiting.value.length > 3 ? GREET_MS / 2 : GREET_MS);
}

async function load() {
  try {
    info.value = await api<ScreenInfoResponse>(`/public/screens/${encodeURIComponent(token)}`);
    checkedIn.value = info.value.checkedIn;
    recent.value = info.value.recent;
    error.value = '';
  } catch (err) {
    error.value = apiErrorMessage(err, 'Link Layar Sapa tidak berlaku.');
  }
}

const live = useLiveCheckins(() => ({ as: 'screen', token }), {
  sync: () => void load(),
  welcome: (arrival) => {
    checkedIn.value += 1;
    recent.value = [arrival, ...recent.value].slice(0, 6);
    waiting.value.push(arrival);
    if (!current.value) next();
  },
  ended: (reason) => {
    info.value = null;
    error.value = reason;
  },
});

// Keep the TV awake while the page is open (where the browser allows it).
let wakeLock: { release: () => Promise<void> } | null = null;
async function keepAwake() {
  try {
    wakeLock = (await (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null;
  } catch {
    wakeLock = null;
  }
}
const onVisible = () => document.visibilityState === 'visible' && void keepAwake();

onMounted(async () => {
  if (!SCREEN_TOKEN.test(token)) {
    error.value = 'Link Layar Sapa tidak lengkap.';
    return;
  }
  await load();
  if (info.value) void live.connect();
  void keepAwake();
  document.addEventListener('visibilitychange', onVisible);
});
onBeforeUnmount(() => {
  clearTimeout(greetTimer);
  void wakeLock?.release().catch(() => undefined);
  document.removeEventListener('visibilitychange', onVisible);
});

function fullscreen() {
  void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

const theme = computed(() => info.value?.theme ?? null);
const look = computed(() => ({
  bg: theme.value?.colors.background ?? '#1f1b16',
  text: theme.value?.colors.text ?? '#f5efe4',
  accent: theme.value?.colors.primary ?? '#d9b66a',
  muted: theme.value?.colors.muted ?? '#c9bfae',
  heading: `"${theme.value?.fonts.heading ?? 'Cormorant Garamond'}", serif`,
  script: `"${theme.value?.fonts.script ?? 'Great Vibes'}", cursive`,
}));
const glow = computed(() => (theme.value ? ornamentUrl('pendar', theme.value) : null));
useHead(() => ({
  link: theme.value
    ? [...new Set([theme.value.fonts.heading, theme.value.fonts.script])].map((f) => ({ rel: 'stylesheet' as const, href: googleFontHref(f) }))
    : [],
}));

const subtitle = (a: ScreenArrival) => [a.groupName, a.pax > 1 ? `${a.pax} orang` : null].filter(Boolean).join(' · ');
</script>

<template>
  <main class="screen" :style="{ background: look.bg, color: look.text, fontFamily: look.heading }" @dblclick="fullscreen">
    <img v-if="glow" :src="glow" alt="" class="screen-glow" aria-hidden="true" />

    <p v-if="error" class="screen-error">{{ error }}</p>

    <template v-else-if="info">
      <Transition name="greet" mode="out-in">
        <section v-if="current" :key="current.checkedInAt + current.guestName" class="screen-center" aria-live="polite">
          <p class="screen-kicker" :style="{ color: look.muted }">{{ info.welcomeText }}</p>
          <h1 class="screen-name" :style="{ fontFamily: look.script, color: look.accent }">{{ current.guestName }}</h1>
          <p v-if="subtitle(current)" class="screen-sub" :style="{ color: look.muted }">{{ subtitle(current) }}</p>
          <p class="screen-sub">di hari bahagia {{ info.wedding.groom }} &amp; {{ info.wedding.bride }}</p>
        </section>

        <section v-else key="idle" class="screen-center">
          <p class="screen-kicker" :style="{ color: look.muted }">The Wedding of</p>
          <h1 class="screen-couple" :style="{ fontFamily: look.script, color: look.accent }">{{ info.wedding.groom }} &amp; {{ info.wedding.bride }}</h1>
          <p v-if="info.wedding.date" class="screen-sub">{{ formatEventDate(info.wedding.date) }}</p>
          <p class="screen-sub" :style="{ color: look.muted }">{{ info.welcomeText }}. Silakan menikmati acara.</p>
        </section>
      </Transition>

      <footer class="screen-footer" :style="{ color: look.muted }">
        <span>{{ checkedIn }} tamu telah hadir</span>
        <span v-if="recent.length" class="screen-recent">
          Baru tiba: <template v-for="(r, i) in recent.slice(0, 4)" :key="i">{{ i ? ' · ' : '' }}{{ r.guestName }}</template>
        </span>
        <span class="screen-dot" :class="{ 'is-live': live.connected.value }" :title="live.connected.value ? 'Terhubung' : 'Menyambung ulang…'" />
      </footer>
    </template>
  </main>
</template>

<style>
.screen {
  position: fixed;
  inset: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  cursor: none;
}
.screen-glow {
  position: absolute;
  width: 90vmin;
  opacity: 0.35;
  pointer-events: none;
}
.screen-center {
  position: relative;
  max-width: 88vw;
}
.screen-kicker {
  margin: 0;
  font-size: clamp(18px, 3vw, 44px);
  letter-spacing: 0.25em;
  text-transform: uppercase;
}
.screen-name {
  margin: 0.15em 0;
  font-size: clamp(56px, 11vw, 180px);
  line-height: 1.1;
  font-weight: 400;
}
.screen-couple {
  margin: 0.15em 0;
  font-size: clamp(48px, 9vw, 150px);
  line-height: 1.1;
  font-weight: 400;
}
.screen-sub {
  margin: 0.3em 0 0;
  font-size: clamp(16px, 2.4vw, 36px);
}
.screen-footer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 3vh;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 2em;
  font-size: clamp(12px, 1.5vw, 22px);
}
.screen-recent {
  max-width: 60vw;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.screen-dot {
  width: 0.6em;
  height: 0.6em;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.3;
}
.screen-dot.is-live {
  background: #4ade80;
  opacity: 0.9;
}
.screen-error {
  font-size: clamp(18px, 2.5vw, 32px);
  max-width: 80vw;
}
.greet-enter-active {
  transition:
    opacity 0.9s ease,
    transform 1.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.greet-leave-active {
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
}
.greet-enter-from {
  opacity: 0;
  transform: scale(0.92) translateY(2vh);
}
.greet-leave-to {
  opacity: 0;
  transform: scale(1.04);
}
@media (prefers-reduced-motion: reduce) {
  .greet-enter-active,
  .greet-leave-active {
    transition: opacity 0.3s;
  }
  .greet-enter-from,
  .greet-leave-to {
    transform: none;
  }
}
</style>
