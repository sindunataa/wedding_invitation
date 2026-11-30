<script setup lang="ts">
const config = useRuntimeConfig();
const { loggedIn, ensureLoaded } = useAuth();
await ensureLoaded();
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 px-4 py-16 sm:px-6">
    <div class="space-y-4">
      <p class="text-xs font-semibold tracking-[0.3em] text-brand-500 uppercase">Undangan pernikahan digital</p>
      <h1 class="font-serif text-4xl leading-tight text-brand-900 sm:text-5xl">
        Rancang undangan pernikahanmu sendiri, sebebas di kanvas.
      </h1>
      <p class="max-w-xl text-lg text-brand-700">
        Pilih template, ubah teks, foto, dan warna, lalu bagikan satu tautan ke semua tamu.
      </p>
    </div>
    <div class="flex flex-wrap gap-3">
      <template v-if="loggedIn">
        <NuxtLink to="/dashboard" class="rounded-lg bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900">
          Buka dashboard
        </NuxtLink>
      </template>
      <template v-else>
        <NuxtLink to="/register" class="rounded-lg bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900">
          Mulai gratis
        </NuxtLink>
        <NuxtLink
          to="/login"
          class="rounded-lg border border-brand-300 bg-white px-5 py-3 font-semibold text-brand-900 hover:bg-brand-50"
        >
          Masuk
        </NuxtLink>
      </template>
    </div>
    <p class="text-sm text-brand-500">
      {{ config.public.appName }} · <NuxtLink to="/status" class="underline hover:text-brand-900">status sistem</NuxtLink>
    </p>
  </main>
</template>
