<script setup lang="ts">
/** Title and tabs shared by the admin pages. */
defineProps<{ title: string }>();

const tabs = [
  { to: '/admin', label: 'Pesanan' },
  { to: '/admin/templates', label: 'Template' },
];
const route = useRoute();
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-serif text-3xl text-brand-900">{{ title }}</h1>
      <NuxtLink to="/dashboard" class="text-sm text-brand-500 underline hover:text-brand-900">Dashboard</NuxtLink>
    </div>
    <nav class="flex gap-1 border-b border-brand-100" aria-label="Menu admin">
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.to"
        :to="tab.to"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-semibold"
        :class="route.path === tab.to ? 'border-brand-700 text-brand-900' : 'border-transparent text-brand-500 hover:text-brand-900'"
        :aria-current="route.path === tab.to ? 'page' : undefined"
      >
        {{ tab.label }}
      </NuxtLink>
    </nav>
  </div>
</template>
