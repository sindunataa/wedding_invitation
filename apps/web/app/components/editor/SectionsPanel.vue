<script setup lang="ts">
import { type DesignSection, SECTION_KINDS, type SectionKind } from '@wedding/design-schema';

defineProps<{ sections: DesignSection[]; activeId: string | null }>();
const emit = defineEmits<{
  select: [id: string];
  add: [kind: SectionKind];
  duplicate: [id: string];
  move: [id: string, delta: -1 | 1];
  remove: [id: string];
}>();

const LABELS: Record<SectionKind, string> = {
  cover: 'Sampul',
  opening: 'Pembuka',
  couple: 'Mempelai',
  event: 'Acara',
  countdown: 'Hitung mundur',
  story: 'Cerita',
  gallery: 'Galeri',
  rsvp: 'RSVP',
  wishes: 'Ucapan',
  gift: 'Amplop digital',
  closing: 'Penutup',
  custom: 'Bebas',
};

const newKind = ref<SectionKind>('custom');
const confirmRemove = ref<string | null>(null);
</script>

<template>
  <div class="space-y-3">
    <ol class="space-y-1">
      <li v-for="(section, i) in sections" :key="section.id">
        <button
          type="button"
          class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm"
          :class="section.id === activeId ? 'bg-brand-100 font-semibold text-brand-900' : 'text-brand-700 hover:bg-brand-50'"
          :aria-current="section.id === activeId ? 'true' : undefined"
          @click="emit('select', section.id)"
        >
          <span class="truncate">{{ i + 1 }}. {{ section.name ?? LABELS[section.kind] }}</span>
          <span class="shrink-0 text-xs text-brand-500">
            {{ section.hidden ? 'tersembunyi · ' : '' }}{{ section.elements.length }}
          </span>
        </button>
        <div v-if="section.id === activeId" class="flex flex-wrap gap-1 px-2 pt-1 pb-2">
          <UiButton variant="ghost" :disabled="i === 0" aria-label="Naikkan section" @click="emit('move', section.id, -1)">
            &uarr;
          </UiButton>
          <UiButton
            variant="ghost"
            :disabled="i === sections.length - 1"
            aria-label="Turunkan section"
            @click="emit('move', section.id, 1)"
          >
            &darr;
          </UiButton>
          <UiButton variant="ghost" @click="emit('duplicate', section.id)">Duplikat</UiButton>
          <template v-if="sections.length > 1">
            <UiButton v-if="confirmRemove !== section.id" variant="ghost" @click="confirmRemove = section.id">
              Hapus
            </UiButton>
            <template v-else>
              <button
                type="button"
                class="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                @click="emit('remove', section.id); confirmRemove = null"
              >
                Yakin hapus
              </button>
              <UiButton variant="ghost" @click="confirmRemove = null">Batal</UiButton>
            </template>
          </template>
        </div>
      </li>
    </ol>

    <form class="flex gap-2 border-t border-brand-100 pt-3" @submit.prevent="emit('add', newKind)">
      <label class="sr-only" for="new-section-kind">Jenis section baru</label>
      <select
        id="new-section-kind"
        v-model="newKind"
        class="min-w-0 flex-1 rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm"
      >
        <option v-for="kind in SECTION_KINDS" :key="kind" :value="kind">{{ LABELS[kind] }}</option>
      </select>
      <UiButton type="submit" variant="secondary">+ Section</UiButton>
    </form>
  </div>
</template>
