<script setup lang="ts">
const config = useRuntimeConfig();
const { user, logout } = useAuth();
const loggingOut = ref(false);

const route = useRoute();
const links = computed(() => [
  {
    to: '/dashboard',
    label: 'Undangan saya',
    active: route.path === '/dashboard' || route.path.startsWith('/dashboard/weddings'),
  },
  { to: '/dashboard/profile', label: 'Profil', active: route.path === '/dashboard/profile' },
]);

async function onLogout() {
  loggingOut.value = true;
  try {
    await logout();
  } finally {
    loggingOut.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen">
    <header class="border-b border-brand-100 bg-white">
      <div class="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <NuxtLink to="/dashboard" class="font-serif text-xl text-brand-900">
          {{ config.public.appName }}
        </NuxtLink>
        <nav class="order-last flex w-full gap-1 sm:order-none sm:w-auto" aria-label="Menu utama">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="rounded-lg px-3 py-1.5 text-sm hover:bg-brand-50"
            :class="link.active ? 'bg-brand-100 font-semibold text-brand-900' : 'text-brand-700'"
            :aria-current="link.active ? 'page' : undefined"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
        <div class="ml-auto flex items-center gap-3">
          <span class="hidden max-w-48 truncate text-sm text-brand-700 sm:inline">{{ user?.name }}</span>
          <UiButton variant="secondary" :loading="loggingOut" @click="onLogout">Keluar</UiButton>
        </div>
      </div>
    </header>
    <main class="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <slot />
    </main>
  </div>
</template>
