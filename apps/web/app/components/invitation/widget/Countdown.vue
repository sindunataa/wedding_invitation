<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { eventStartInstant, type PublicWeddingInfo } from '@wedding/types';

const props = defineProps<{
  widget: Extract<Widget, { kind: 'countdown' }>;
  wedding?: PublicWeddingInfo;
  interactive: boolean;
}>();

const event = computed(() => findWidgetEvent(props.wedding, props.widget.event));
const target = computed(() =>
  event.value ? eventStartInstant(event.value.date, event.value.startTime, props.wedding!.timezone).getTime() : null,
);

/** null until mounted: the server and the browser must render the same first HTML. */
const now = ref<number | null>(null);
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  now.value = Date.now();
  if (props.interactive) timer = setInterval(() => (now.value = Date.now()), 1000);
});
onBeforeUnmount(() => clearInterval(timer));

const parts = computed(() => {
  if (target.value === null || now.value === null) return null;
  const left = Math.max(0, target.value - now.value);
  const s = Math.floor(left / 1000);
  return { done: left === 0, values: [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60] };
});
const LABELS = ['Hari', 'Jam', 'Menit', 'Detik'];
const pad = (n: number) => String(n).padStart(2, '0');
</script>

<template>
  <div class="w-countdown">
    <p v-if="!event" class="w-countdown__note">Atur tanggal acara di menu Acara.</p>
    <p v-else-if="parts?.done" class="w-countdown__note">{{ widget.finishedText }}</p>
    <div v-else class="w-countdown__grid" role="timer" :aria-label="parts ? `${parts.values[0]} hari lagi` : undefined">
      <div v-for="(label, i) in LABELS" :key="label" class="w-countdown__cell w-card">
        <span class="w-countdown__num">{{ parts ? pad(parts.values[i]!) : '--' }}</span>
        <span class="w-countdown__label">{{ label }}</span>
      </div>
    </div>
  </div>
</template>

<style>
.w-countdown {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.w-countdown__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5em;
  width: 100%;
  height: 100%;
}
.w-countdown__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.3em;
}
.w-countdown__num {
  font-family: var(--w-heading);
  font-size: 2.2em;
  font-weight: 700;
  line-height: 1;
  color: var(--w-accent);
  font-variant-numeric: tabular-nums;
}
.w-countdown__label {
  margin-top: 0.35em;
  font-size: 0.7em;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--w-muted);
}
.w-countdown__note {
  margin: 0;
}
</style>
