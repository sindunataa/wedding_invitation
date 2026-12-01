<script setup lang="ts">
import type { AssetListResponse, AssetUrlMap, DesignResponse, WeddingResponse } from '@wedding/types';

/**
 * Owner-only preview of the current (saved) design, published or not. Same rendering as the
 * public page, plus a bar to go back.
 */
definePageMeta({ middleware: 'auth' });

const route = useRoute();
const api = useApi();
const id = String(route.params.id);

const { data, error } = await useAsyncData(`preview:${id}`, async () => {
  const [w, d, a] = await Promise.all([
    api<WeddingResponse>(`/weddings/${id}`),
    api<DesignResponse>(`/weddings/${id}/design`),
    api<AssetListResponse>(`/weddings/${id}/assets`),
  ]);
  const assets: AssetUrlMap = Object.fromEntries(
    a.assets.map((x) => [x.id, { url: x.url, kind: x.kind, width: x.width, height: x.height }]),
  );
  return { wedding: w.wedding, design: d.design.document, assets };
});
if (error.value || !data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Undangan tidak ditemukan', fatal: true });
}

const guestName = computed(() => (typeof route.query.to === 'string' ? route.query.to.slice(0, 60) : ''));
const config = useRuntimeConfig();
useHead({ title: () => `Pratinjau · ${data.value?.wedding.title ?? ''}`, meta: [{ name: 'robots', content: 'noindex' }] });
</script>

<template>
  <div v-if="data">
    <div
      class="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-brand-900 px-4 py-2 text-sm text-white"
    >
      <span>
        Pratinjau
        <template v-if="data.wedding.status === 'published'">
          · dipublikasikan di
          <a :href="`${config.public.siteUrl}/${data.wedding.slug}`" target="_blank" rel="noopener" class="underline">
            /{{ data.wedding.slug }}
          </a>
        </template>
        <template v-else>· belum dipublikasikan, tamu belum bisa melihatnya</template>
      </span>
      <span class="flex gap-3">
        <NuxtLink :to="`/editor/${id}`" class="underline">Kembali ke editor</NuxtLink>
        <NuxtLink :to="`/dashboard/weddings/${id}`" class="underline">Kelola undangan</NuxtLink>
      </span>
    </div>
    <InvitationView :wedding="data.wedding" :design="data.design" :assets="data.assets" :guest-name="guestName" />
  </div>
</template>
