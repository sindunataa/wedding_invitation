<script setup lang="ts">
const props = withDefaults(
  defineProps<{ label: string; modelValue: number; min?: number; max?: number; step?: number; suffix?: string }>(),
  { min: undefined, max: undefined, step: 1, suffix: undefined },
);
const emit = defineEmits<{ 'update:modelValue': [value: number] }>();
const id = useId();

function onInput(event: Event) {
  const value = Number.parseFloat((event.target as HTMLInputElement).value);
  if (Number.isNaN(value)) return;
  const clamped = Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, value));
  emit('update:modelValue', clamped);
}
</script>

<template>
  <div class="space-y-1">
    <label :for="id" class="block text-xs font-medium text-brand-700">{{ label }}</label>
    <div class="flex items-center rounded-md border border-brand-100 bg-white focus-within:border-brand-500">
      <input
        :id="id"
        type="number"
        :value="Math.round(modelValue * 100) / 100"
        :min="min"
        :max="max"
        :step="step"
        class="w-full min-w-0 bg-transparent px-2 py-1.5 text-sm outline-none"
        @input="onInput"
      />
      <span v-if="suffix" class="pr-2 text-xs text-brand-500">{{ suffix }}</span>
    </div>
  </div>
</template>
