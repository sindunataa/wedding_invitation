<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { eventStartInstant, googleCalendarUrl, type PublicWeddingInfo } from '@wedding/types';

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

const requestUrl = useRequestURL();
/** "Add to Google Calendar" for the event, with the invitation link in the description. */
const calendarUrl = computed(() => {
  const w = props.wedding;
  // Designs saved before the button existed have no flag: show it (the schema default).
  if (props.widget.calendarButton === false || !event.value || !w) return null;
  const couple = `${w.couple.groom.nickname} & ${w.couple.bride.nickname}`;
  return googleCalendarUrl(event.value, w.timezone, `${event.value.name} ${couple}`, `Undangan: ${requestUrl.origin}/${w.slug}`);
});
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
    <a
      v-if="calendarUrl && !parts?.done"
      class="w-button w-countdown__calendar"
      :href="interactive ? calendarUrl : undefined"
      target="_blank"
      rel="noopener"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v13H4zM4 10h16M8 4v4M16 4v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /></svg>
      {{ widget.calendarText || 'Tambah ke Kalender' }}
    </a>
  </div>
</template>

<style>
.w-countdown {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  text-align: center;
}
.w-countdown__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5em;
  width: 100%;
  flex: 1;
  min-height: 0;
}
.w-countdown__calendar {
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  flex: none;
  text-decoration: none;
}
.w-countdown__calendar svg {
  width: 1.1em;
  height: 1.1em;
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
