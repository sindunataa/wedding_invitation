<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import type { PublicWeddingInfo } from '@wedding/types';

const props = defineProps<{
  widget: Extract<Widget, { kind: 'map' }>;
  wedding?: PublicWeddingInfo;
  interactive: boolean;
}>();

const event = computed(() => findWidgetEvent(props.wedding, props.widget.event));
const query = computed(() => (event.value ? [event.value.venueName, event.value.address].filter(Boolean).join(', ') : ''));
/** Google's keyless embed of a search; precise pins come from the couple's own Maps link. */
const embedUrl = computed(() =>
  query.value ? `https://maps.google.com/maps?q=${encodeURIComponent(query.value)}&z=15&output=embed` : null,
);
const openUrl = computed(
  () =>
    event.value?.mapsUrl ??
    (query.value ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.value)}` : null),
);
</script>

<template>
  <div class="w-map">
    <div class="w-map__frame w-card">
      <iframe
        v-if="interactive && embedUrl"
        :src="embedUrl"
        :title="`Peta ${event?.venueName ?? ''}`"
        loading="lazy"
        referrerpolicy="no-referrer-when-downgrade"
      />
      <p v-else class="w-map__placeholder">{{ event ? `📍 ${event.venueName}` : 'Atur tempat acara di menu Acara.' }}</p>
    </div>
    <a v-if="openUrl" class="w-button" :href="interactive ? openUrl : undefined" target="_blank" rel="noopener">
      {{ widget.buttonText }}
    </a>
  </div>
</template>

<style>
.w-map {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
}
.w-map__frame {
  flex: 1;
  width: 100%;
  padding: 0;
  overflow: hidden;
}
.w-map__frame iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}
.w-map__placeholder {
  display: flex;
  height: 100%;
  margin: 0;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 1em;
}
</style>
