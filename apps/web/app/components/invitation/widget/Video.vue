<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { videoEmbed } from '@wedding/types';

/**
 * A YouTube or Vimeo video. Shows the preview image with a play button; the player (and the
 * provider's scripts) only load once the guest presses play.
 */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'video' }>;
  interactive: boolean;
}>();

const embed = computed(() => (props.widget.url ? videoEmbed(props.widget.url) : null));
const playing = ref(false);
watch(() => props.widget.url, () => (playing.value = false));
</script>

<template>
  <div class="w-video">
    <div class="w-video__frame">
      <iframe
        v-if="embed && playing"
        :src="embed.embedUrl"
        :title="widget.caption || 'Video'"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      />
      <button
        v-else-if="embed"
        type="button"
        class="w-video__poster"
        :style="embed.thumbnail ? { backgroundImage: `url(${embed.thumbnail})` } : undefined"
        :aria-label="`Putar video${widget.caption ? `: ${widget.caption}` : ''}`"
        :disabled="!interactive"
        @click="playing = true"
      >
        <span class="w-video__play" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
        </span>
      </button>
      <p v-else class="w-video__empty">{{ widget.url ? 'Link belum dikenali. Pakai link YouTube atau Vimeo.' : 'Tempel link YouTube atau Vimeo di panel properti.' }}</p>
    </div>
    <p v-if="widget.caption" class="w-video__caption">{{ widget.caption }}</p>
  </div>
</template>

<style>
.w-video {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5em;
}
.w-video__frame {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 0.6em;
  background: #111;
}
.w-video__frame iframe,
.w-video__poster {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
.w-video__poster {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #111 center / cover no-repeat;
}
.w-video__play {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.2em;
  height: 3.2em;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.9);
  color: #111;
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.35);
}
.w-video__play svg {
  width: 1.5em;
  height: 1.5em;
  margin-left: 0.15em;
}
.w-video__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 1em;
  color: #ddd;
  font-size: 0.8em;
  text-align: center;
}
.w-video__caption {
  margin: 0;
  text-align: center;
  font-size: 0.85em;
  color: var(--w-muted);
}
</style>
