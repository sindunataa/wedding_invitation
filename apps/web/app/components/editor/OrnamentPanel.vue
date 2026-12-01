<script setup lang="ts">
import { ORNAMENTS, type OrnamentInfo, ornamentUrl, type Theme } from '@wedding/design-schema';

/** Built-in ornaments, drawn in the design's theme colours. */
defineProps<{
  theme: Theme | null;
  /** What a click does with the selected element (shown as a hint). */
  hint: string;
}>();
const emit = defineEmits<{ pick: [ornament: OrnamentInfo] }>();

const query = ref('');
const list = computed(() => {
  const q = query.value.trim().toLowerCase();
  return q ? ORNAMENTS.filter((o) => o.name.toLowerCase().includes(q) || o.id.includes(q)) : ORNAMENTS;
});
</script>

<template>
  <div class="space-y-3">
    <input
      v-model="query"
      type="search"
      placeholder="Cari ornamen…"
      aria-label="Cari ornamen"
      class="w-full rounded-md border border-brand-100 px-2 py-1.5 text-sm"
    />
    <p class="text-xs text-brand-500">{{ hint }} Warnanya mengikuti tema desain.</p>
    <ul class="grid grid-cols-2 gap-2">
      <li v-for="o in list" :key="o.id">
        <button
          type="button"
          class="flex w-full flex-col items-center gap-1 rounded-lg border border-brand-100 p-2 focus-visible:ring-4 focus-visible:ring-brand-300"
          :style="{ background: theme?.colors.background }"
          :title="o.name"
          @click="emit('pick', o)"
        >
          <img v-if="theme" :src="ornamentUrl(o.id, theme)" :alt="o.name" class="h-20 w-full object-contain" loading="lazy" />
          <span class="line-clamp-2 text-center text-xs text-brand-700">{{ o.name }}</span>
        </button>
      </li>
    </ul>
    <p v-if="!list.length" class="text-sm text-brand-500">Tidak ada ornamen yang cocok.</p>
  </div>
</template>
