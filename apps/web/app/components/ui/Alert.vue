<script setup lang="ts">
const props = withDefaults(defineProps<{ tone?: 'error' | 'success' | 'info' }>(), { tone: 'info' });

const tones = {
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-brand-100 bg-brand-50 text-brand-700',
} as const;
</script>

<template>
  <div
    :role="props.tone === 'error' ? 'alert' : 'status'"
    class="rounded-lg border px-4 py-3 text-sm"
    :class="tones[props.tone]"
  >
    <slot />
  </div>
</template>
