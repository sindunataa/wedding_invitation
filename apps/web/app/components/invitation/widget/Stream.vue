<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { formatEventDate, formatEventTime, type PublicWeddingInfo, streamPlatform } from '@wedding/types';

/** Live stream: when and where to watch for guests who cannot come. */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'stream' }>;
  wedding?: PublicWeddingInfo;
  interactive: boolean;
}>();

const event = computed(() => findWidgetEvent(props.wedding, props.widget.event));
const platform = computed(() => (props.widget.url ? streamPlatform(props.widget.url) : null));
</script>

<template>
  <div class="w-stream">
    <div class="w-card w-stream__card">
      <p class="w-stream__live"><span class="w-stream__dot" aria-hidden="true" /> Live streaming{{ platform ? ` · ${platform}` : '' }}</p>
      <p v-if="event" class="w-stream__when">
        {{ formatEventDate(event.date) }}<br />
        <span>{{ formatEventTime(event.startTime, event.endTime, wedding!.timezone) }}</span>
      </p>
      <p v-if="widget.note" class="w-stream__note">{{ widget.note }}</p>
      <a
        v-if="widget.url"
        class="w-button"
        :href="interactive ? widget.url : undefined"
        target="_blank"
        rel="noopener"
      >
        {{ widget.buttonText }}
      </a>
      <p v-else class="w-stream__note">{{ interactive ? 'Link siaran akan dibagikan menjelang acara.' : 'Tempel link siaran di panel properti.' }}</p>
    </div>
  </div>
</template>

<style>
.w-stream {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.w-stream__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  width: 100%;
  max-height: 100%;
  box-sizing: border-box;
  padding: 1.2em 1em;
}
.w-stream p {
  margin: 0;
}
.w-stream__live {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
  font-size: 0.75em;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--w-accent);
}
.w-stream__dot {
  width: 0.65em;
  height: 0.65em;
  border-radius: 50%;
  background: #e5484d;
  animation: w-stream-pulse 1.6s ease-in-out infinite;
}
@keyframes w-stream-pulse {
  50% {
    opacity: 0.35;
  }
}
.w-stream__when {
  font-family: var(--w-heading);
  font-size: 1.1em;
  line-height: 1.35;
}
.w-stream__when span {
  font-family: var(--w-font);
  font-size: 0.8em;
  color: var(--w-muted);
}
.w-stream__note {
  font-size: 0.85em;
  color: var(--w-muted);
}
@media (prefers-reduced-motion: reduce) {
  .w-stream__dot {
    animation: none;
  }
}
</style>
