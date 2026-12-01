<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { type AssetUrlMap, resolveAssetUrl } from '@wedding/types';

/**
 * Background music: a floating play/pause button (bottom right of the invitation column).
 * Browsers block sound until the visitor interacts, so autoplay starts on the first tap/scroll.
 */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'music' }>;
  assets: AssetUrlMap;
  interactive: boolean;
}>();

const src = computed(() => resolveAssetUrl(props.widget.src, props.assets));
const audio = ref<HTMLAudioElement | null>(null);
const playing = ref(false);

async function play() {
  try {
    await audio.value?.play();
  } catch {
    // Still blocked; the next interaction tries again.
  }
}
function toggle() {
  if (!audio.value) return;
  if (audio.value.paused) void play();
  else audio.value.pause();
}

const START_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
function startOnce() {
  START_EVENTS.forEach((e) => window.removeEventListener(e, startOnce));
  if (audio.value?.paused) void play();
}

onMounted(() => {
  if (!props.interactive || !src.value || !props.widget.autoplay) return;
  void play();
  START_EVENTS.forEach((e) => window.addEventListener(e, startOnce, { passive: true }));
});
onBeforeUnmount(() => {
  START_EVENTS.forEach((e) => window.removeEventListener(e, startOnce));
  audio.value?.pause();
});
</script>

<template>
  <div v-if="interactive && src">
    <audio
      ref="audio"
      :src="src"
      :loop="widget.loop"
      preload="auto"
      @play="playing = true"
      @pause="playing = false"
    />
    <button
      type="button"
      class="w-music"
      :class="{ 'w-music--playing': playing }"
      :aria-label="playing ? 'Jeda musik' : 'Putar musik'"
      :aria-pressed="playing"
      @click.stop="toggle"
    >
      {{ playing ? '❚❚' : '♪' }}
    </button>
  </div>
  <div v-else class="w-music-placeholder" aria-hidden="true">♪</div>
</template>

<style>
.w-music {
  position: fixed;
  z-index: 40;
  bottom: 16px;
  /* Inside the 480px invitation column on wide screens. */
  right: max(16px, calc((100vw - 480px) / 2 + 16px));
  width: 48px;
  height: 48px;
  border: 0;
  border-radius: 999px;
  background: var(--w-accent);
  color: var(--w-on-accent);
  font-size: 18px !important;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.25);
}
.w-music--playing {
  animation: w-music-pulse 2s ease-in-out infinite;
}
@keyframes w-music-pulse {
  50% {
    box-shadow: 0 0 0 10px rgb(0 0 0 / 0);
    transform: scale(1.05);
  }
}
.w-music-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: var(--w-accent);
  color: var(--w-on-accent);
  font-size: 2em;
}
@media (prefers-reduced-motion: reduce) {
  .w-music--playing {
    animation: none;
  }
}
</style>
