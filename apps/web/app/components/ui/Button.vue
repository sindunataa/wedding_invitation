<script setup lang="ts">
withDefaults(
  defineProps<{
    type?: 'button' | 'submit';
    variant?: 'primary' | 'secondary' | 'ghost';
    loading?: boolean;
    disabled?: boolean;
    block?: boolean;
  }>(),
  { type: 'button', variant: 'primary', loading: false, disabled: false, block: false },
);

const variants = {
  primary: 'bg-brand-700 text-white hover:bg-brand-900 focus-visible:ring-brand-300',
  secondary: 'border border-brand-300 bg-white text-brand-900 hover:bg-brand-50 focus-visible:ring-brand-100',
  ghost: 'text-brand-700 hover:bg-brand-100 focus-visible:ring-brand-100',
} as const;
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    class="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60"
    :class="[variants[variant], block ? 'w-full' : '']"
  >
    <span
      v-if="loading"
      class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
      aria-hidden="true"
    />
    <slot />
  </button>
</template>
