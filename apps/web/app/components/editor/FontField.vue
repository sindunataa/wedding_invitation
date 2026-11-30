<script setup lang="ts">
import type { FontValue, Theme } from '@wedding/design-schema';

const props = defineProps<{ label: string; modelValue: FontValue; theme: Theme }>();
const emit = defineEmits<{ 'update:modelValue': [value: FontValue] }>();
const id = useId();

const options = computed(() => {
  const tokens = [
    { value: '$heading', label: `Tema judul (${props.theme.fonts.heading})` },
    { value: '$body', label: `Tema isi (${props.theme.fonts.body})` },
    { value: '$script', label: `Tema hias (${props.theme.fonts.script})` },
  ];
  const families = new Set<string>([...FONT_CHOICES, ...Object.values(props.theme.fonts)]);
  if (!props.modelValue.startsWith('$')) families.add(props.modelValue);
  return [...tokens, ...[...families].map((f) => ({ value: f, label: f }))];
});
</script>

<template>
  <div class="space-y-1">
    <label :for="id" class="block text-xs font-medium text-brand-700">{{ label }}</label>
    <select
      :id="id"
      :value="modelValue"
      class="w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-500"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value as FontValue)"
    >
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
  </div>
</template>
