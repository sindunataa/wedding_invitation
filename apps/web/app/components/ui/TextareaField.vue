<script setup lang="ts">
const model = defineModel<string>({ default: '' });

withDefaults(
  defineProps<{ label: string; rows?: number; error?: string; hint?: string; placeholder?: string }>(),
  { rows: 3, error: undefined, hint: undefined, placeholder: undefined },
);

const id = useId();
</script>

<template>
  <div class="space-y-1.5">
    <label :for="id" class="block text-sm font-medium text-brand-900">{{ label }}</label>
    <textarea
      :id="id"
      v-model="model"
      :rows="rows"
      :placeholder="placeholder"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? `${id}-error` : hint ? `${id}-hint` : undefined"
      class="block w-full rounded-lg border bg-white px-3 py-2.5 text-base text-brand-900 outline-none placeholder:text-brand-300 focus:ring-4"
      :class="
        error
          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
          : 'border-brand-100 focus:border-brand-500 focus:ring-brand-100'
      "
    ></textarea>
    <p v-if="error" :id="`${id}-error`" class="text-sm text-rose-600">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-sm text-brand-500">{{ hint }}</p>
  </div>
</template>
