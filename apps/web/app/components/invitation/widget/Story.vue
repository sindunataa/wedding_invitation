<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';

defineProps<{ widget: Extract<Widget, { kind: 'story' }> }>();
</script>

<template>
  <div class="w-scroll">
    <ol class="w-story">
      <li v-for="(item, i) in widget.items" :key="i" class="w-story__item">
        <span class="w-story__dot" aria-hidden="true" />
        <p class="w-story__date">{{ item.date }}</p>
        <p class="w-story__title">{{ item.title }}</p>
        <p class="w-story__text">{{ item.text }}</p>
      </li>
    </ol>
    <p v-if="!widget.items.length" class="w-card">Tambahkan cerita kalian di editor.</p>
  </div>
</template>

<style>
.w-story {
  position: relative;
  margin: 0;
  padding: 0 0 0 1.4em;
  list-style: none;
  border-left: 2px solid var(--w-accent);
}
.w-story__item {
  position: relative;
  padding-bottom: 1.1em;
}
.w-story__item p {
  margin: 0;
}
.w-story__dot {
  position: absolute;
  top: 0.3em;
  left: calc(-1.4em - 0.45em - 1px);
  width: 0.9em;
  height: 0.9em;
  border-radius: 999px;
  background: var(--w-accent);
  box-shadow: 0 0 0 0.25em var(--w-surface);
}
.w-story__date {
  font-size: 0.75em;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--w-accent);
}
.w-story__title {
  font-family: var(--w-heading);
  font-size: 1.2em;
  font-weight: 700;
}
.w-story__text {
  color: var(--w-muted);
  white-space: pre-line;
}
</style>
