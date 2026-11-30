<script setup lang="ts">
import { EVENT_KIND_LABELS, EVENT_KINDS, type EventKind } from '@wedding/types';

export interface EventForm {
  /** Stable key for v-for while the list is edited (not sent to the API). */
  key: number;
  kind: EventKind;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  venueName: string;
  address: string;
  mapsUrl: string;
}

const model = defineModel<EventForm>({ required: true });

defineProps<{
  index: number;
  /** Time zone label, e.g. "WIB". */
  zone: string;
  /** Field errors keyed by field name ("date", "startTime", ...). */
  errors: Record<string, string | undefined>;
  first: boolean;
  last: boolean;
}>();

const emit = defineEmits<{ moveUp: []; moveDown: []; remove: [] }>();

const kindOptions = EVENT_KINDS.map((kind) => ({ value: kind, label: EVENT_KIND_LABELS[kind] }));

function set<K extends keyof EventForm>(key: K, value: EventForm[K]) {
  model.value = { ...model.value, [key]: value };
}

function setKind(value: string) {
  const kind = value as EventKind;
  const current = model.value;
  // Keep a custom name; replace it only while it is still the previous kind's default label.
  const name = current.name === '' || current.name === EVENT_KIND_LABELS[current.kind] ? EVENT_KIND_LABELS[kind] : current.name;
  model.value = { ...current, kind, name };
}
</script>

<template>
  <section class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6" :aria-label="`Acara ${index + 1}`">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-semibold text-brand-900">{{ model.name || `Acara ${index + 1}` }}</h2>
      <div class="flex gap-1">
        <UiButton variant="ghost" :disabled="first" :aria-label="`Naikkan ${model.name}`" @click="emit('moveUp')">
          &uarr;
        </UiButton>
        <UiButton variant="ghost" :disabled="last" :aria-label="`Turunkan ${model.name}`" @click="emit('moveDown')">
          &darr;
        </UiButton>
        <UiButton variant="ghost" @click="emit('remove')">Hapus</UiButton>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <UiSelectField
        :model-value="model.kind"
        label="Jenis acara"
        :options="kindOptions"
        :error="errors.kind"
        @update:model-value="setKind"
      />
      <UiTextField
        :model-value="model.name"
        label="Nama acara"
        :error="errors.name"
        @update:model-value="set('name', $event)"
      />
    </div>
    <div class="grid gap-4 sm:grid-cols-3">
      <UiTextField
        :model-value="model.date"
        label="Tanggal"
        type="date"
        :error="errors.date"
        @update:model-value="set('date', $event)"
      />
      <UiTextField
        :model-value="model.startTime"
        :label="`Mulai (${zone})`"
        type="time"
        :error="errors.startTime"
        @update:model-value="set('startTime', $event)"
      />
      <UiTextField
        :model-value="model.endTime"
        :label="`Selesai (${zone})`"
        type="time"
        hint="Kosongkan bila sampai selesai."
        :error="errors.endTime"
        @update:model-value="set('endTime', $event)"
      />
    </div>
    <UiTextField
      :model-value="model.venueName"
      label="Nama tempat"
      placeholder="Masjid Agung ..."
      :error="errors.venueName"
      @update:model-value="set('venueName', $event)"
    />
    <UiTextareaField
      :model-value="model.address"
      label="Alamat"
      :rows="2"
      :error="errors.address"
      @update:model-value="set('address', $event)"
    />
    <UiTextField
      :model-value="model.mapsUrl"
      label="Link Google Maps"
      type="url"
      placeholder="https://maps.app.goo.gl/..."
      :error="errors.mapsUrl"
      @update:model-value="set('mapsUrl', $event)"
    />
  </section>
</template>
