<script setup lang="ts">
import { resolveColor, type Theme, type Widget } from '@wedding/design-schema';

/** Dress code: the colours guests are invited to wear, as swatches. */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'dresscode' }>;
  theme: Theme;
}>();

const swatches = computed(() => props.widget.colors.map((c) => resolveColor(c, props.theme)));
</script>

<template>
  <div class="w-dress">
    <p v-if="widget.note" class="w-dress__note">{{ widget.note }}</p>
    <ul class="w-dress__swatches" :aria-label="`Warna pakaian: ${swatches.join(', ')}`">
      <li v-for="(c, i) in swatches" :key="i" :style="{ background: c }" />
    </ul>
  </div>
</template>

<style>
.w-dress {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1em;
  text-align: center;
}
.w-dress__note {
  margin: 0;
  font-size: 0.9em;
}
.w-dress__swatches {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.7em;
  margin: 0;
  padding: 0;
  list-style: none;
}
.w-dress__swatches li {
  width: 2.6em;
  height: 2.6em;
  border-radius: 50%;
  box-shadow:
    0 0 0 0.15em var(--w-surface),
    0 0 0 0.22em color-mix(in srgb, var(--w-color) 25%, transparent);
}
</style>
