<script setup lang="ts">
/** Shell of the public information pages (pricing, legal, contact). */
const props = defineProps<{ title: string; updated?: string }>();
const config = useRuntimeConfig();
useHead({ title: () => `${props.title} · ${config.public.appName}` });
</script>

<template>
  <main class="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
    <NuxtLink to="/" class="text-sm font-semibold text-brand-500 hover:text-brand-900">← {{ config.public.appName }}</NuxtLink>
    <header class="space-y-2">
      <h1 class="font-serif text-3xl text-brand-900 sm:text-4xl">{{ title }}</h1>
      <p v-if="updated" class="text-sm text-brand-500">Terakhir diperbarui {{ updated }}</p>
    </header>
    <div class="info-page space-y-4 text-brand-700">
      <slot />
    </div>
    <SiteFooter />
  </main>
</template>

<style scoped>
.info-page :deep(h2) {
  margin-top: 2rem;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--color-brand-900);
}
.info-page :deep(ul) {
  list-style: disc;
  padding-left: 1.25rem;
}
.info-page :deep(li + li) {
  margin-top: 0.25rem;
}
.info-page :deep(a) {
  text-decoration: underline;
}
</style>
