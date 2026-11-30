<script setup lang="ts">
const config = useRuntimeConfig();
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-4 py-10">
    <NuxtLink to="/" class="mb-8 font-serif text-2xl text-brand-900">
      {{ config.public.appName }}
    </NuxtLink>
    <main class="w-full max-w-md rounded-2xl border border-brand-100 bg-white p-6 shadow-sm sm:p-8">
      <slot />
    </main>
  </div>
</template>
