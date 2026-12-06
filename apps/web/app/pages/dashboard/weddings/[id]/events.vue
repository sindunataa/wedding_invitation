<script setup lang="ts">
import type { EventForm } from '~/components/wedding/EventFields.vue';
import {
  EVENT_KIND_LABELS,
  type EventKind,
  eventsSchema,
  MAX_EVENTS,
  type WeddingEventDto,
  type WeddingResponse,
  WEDDING_TIMEZONES,
} from '@wedding/types';

const wedding = useWedding();
const api = useApi();

let nextKey = 0;
function toForm(e: WeddingEventDto): EventForm {
  return {
    key: nextKey++,
    kind: e.kind,
    name: e.name,
    date: e.date,
    startTime: e.startTime,
    endTime: e.endTime ?? '',
    venueName: e.venueName,
    address: e.address ?? '',
    mapsUrl: e.mapsUrl ?? '',
  };
}

const events = ref<EventForm[]>(wedding.value.events.map(toForm));
const errors = ref<FieldErrors>({});
const message = ref<{ tone: 'success' | 'error' | 'info'; text: string; details?: string[] } | null>(null);
const pending = ref(false);

const zone = computed(() => WEDDING_TIMEZONES[wedding.value.timezone].label);

function addEvent() {
  const kind: EventKind = events.value.length === 0 ? 'akad' : 'resepsi';
  const previous = events.value.at(-1);
  events.value.push({
    key: nextKey++,
    kind,
    name: EVENT_KIND_LABELS[kind],
    date: previous?.date ?? '',
    startTime: '',
    endTime: '',
    venueName: previous?.venueName ?? '',
    address: previous?.address ?? '',
    mapsUrl: previous?.mapsUrl ?? '',
  });
}

function move(index: number, delta: number) {
  const list = events.value;
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target]!, list[index]!];
  errors.value = {};
}

function remove(index: number) {
  events.value.splice(index, 1);
  errors.value = {};
}

/** Errors of one event, keyed by field name, from the flat "events.<i>.<field>" map. */
function errorsFor(index: number): Record<string, string | undefined> {
  const prefix = `events.${index}.`;
  return Object.fromEntries(
    Object.entries(errors.value)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, message]) => [path.slice(prefix.length), message]),
  );
}

async function save() {
  message.value = null;
  const body = { events: events.value.map(({ key: _key, ...e }) => e) };
  const check = validateForm(eventsSchema, body);
  if (!check.ok) {
    errors.value = check.errors;
    message.value = { tone: 'error', text: check.errors.events ?? 'Periksa lagi isian yang ditandai merah.' };
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    const res = await saveWithCorrection((useCorrection) =>
      api<WeddingResponse>(`/weddings/${wedding.value.id}/events`, {
        method: 'PUT',
        body: check.data,
        query: useCorrection ? { useCorrection: 'true' } : undefined,
      }),
    );
    if (!res) {
      message.value = { tone: 'info', text: 'Belum disimpan. Tanggal acara tidak diubah.' };
      return;
    }
    wedding.value = res.wedding;
    events.value = res.wedding.events.map(toForm);
    message.value = { tone: 'success', text: 'Acara tersimpan.' };
  } catch (e) {
    errors.value = apiFieldErrors(e);
    message.value = { tone: 'error', text: apiErrorMessage(e), details: apiErrorList(e).filter(Boolean) };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-6" novalidate @submit.prevent="save">
    <WeddingIdentityLockNote />
    <UiAlert v-if="message" :tone="message.tone">
      {{ message.text }}
      <ul v-if="message.details?.length && message.tone === 'error'" class="mt-2 list-disc pl-5">
        <li v-for="d in message.details" :key="d">{{ d }}</li>
      </ul>
    </UiAlert>

    <p
      v-if="!events.length"
      class="rounded-2xl border border-dashed border-brand-300 bg-white p-6 text-center text-sm text-brand-700"
    >
      Belum ada acara. Tambahkan akad, pemberkatan, atau resepsi.
    </p>

    <WeddingEventFields
      v-for="(item, i) in events"
      :key="item.key"
      :model-value="item"
      :index="i"
      :zone="zone"
      :errors="errorsFor(i)"
      :first="i === 0"
      :last="i === events.length - 1"
      @move-up="move(i, -1)"
      @move-down="move(i, 1)"
      @remove="remove(i)"
      @update:model-value="events[i] = $event"
    />

    <div class="flex flex-wrap gap-3">
      <UiButton variant="secondary" :disabled="events.length >= MAX_EVENTS" @click="addEvent">+ Tambah acara</UiButton>
      <UiButton type="submit" :loading="pending">Simpan acara</UiButton>
    </div>
  </form>
</template>
