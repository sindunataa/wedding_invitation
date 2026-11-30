<script setup lang="ts">
import type { WeddingStatus } from '@wedding/types';

defineProps<{ status: WeddingStatus }>();
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
    :class="status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-100 text-brand-700'"
  >
    <span
      class="size-1.5 rounded-full"
      :class="status === 'published' ? 'bg-emerald-500' : 'bg-brand-500'"
      aria-hidden="true"
    />
    {{ status === 'published' ? 'Dipublikasikan' : 'Draf' }}
  </span>
</template>
