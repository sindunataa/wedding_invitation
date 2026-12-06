<script setup lang="ts">
const business = useBusiness();
const links = [
  { to: '/harga', label: 'Harga' },
  { to: '/syarat-ketentuan', label: 'Syarat & Ketentuan' },
  { to: '/kebijakan-privasi', label: 'Kebijakan Privasi' },
  { to: '/kebijakan-refund', label: 'Kebijakan Refund' },
  { to: '/kontak', label: 'Kontak' },
  { to: '/status', label: 'Status sistem' },
];
</script>

<template>
  <footer class="space-y-2 border-t border-brand-100 pt-6 text-sm text-brand-500">
    <nav class="flex flex-wrap gap-x-4 gap-y-1" aria-label="Informasi">
      <NuxtLink v-for="l in links" :key="l.to" :to="l.to" class="hover:text-brand-900 hover:underline">{{ l.label }}</NuxtLink>
    </nav>
    <p>© {{ new Date().getFullYear() }} {{ business.name }}</p>
  </footer>
</template>
