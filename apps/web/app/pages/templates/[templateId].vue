<script setup lang="ts">
import type { DesignResponse, TemplateDetailResponse, WeddingResponse } from '@wedding/types';

/**
 * Full-size template preview with the couple's own data:
 * /templates/<templateId>?wedding=<weddingId>&variant=<variantId>
 */
definePageMeta({ middleware: 'auth' });

const route = useRoute();
const api = useApi();
const templateId = String(route.params.templateId);
const weddingId = typeof route.query.wedding === 'string' ? route.query.wedding : '';
if (!weddingId) {
  await navigateTo('/dashboard', { replace: true });
}
const variant = computed(() => (typeof route.query.variant === 'string' ? route.query.variant : ''));

const { data: wedding, error: weddingError } = await useAsyncData(`template-wedding:${weddingId}`, () =>
  api<WeddingResponse>(`/weddings/${weddingId}`).then((r) => r.wedding),
);
const { data: detail, error } = await useAsyncData(
  () => `template:${templateId}:${variant.value}`,
  () => api<TemplateDetailResponse>(`/templates/${templateId}`, { query: { variant: variant.value || undefined } }),
);
if (weddingError.value || error.value || !wedding.value || !detail.value) {
  throw createError({ statusCode: 404, statusMessage: 'Template tidak ditemukan', fatal: true });
}
useHead({ title: () => `Template ${detail.value?.template.name ?? ''}`, meta: [{ name: 'robots', content: 'noindex' }] });

const confirming = ref(false);
const applying = ref(false);
const applyError = ref('');
async function apply() {
  applyError.value = '';
  applying.value = true;
  try {
    await api<DesignResponse>(`/weddings/${weddingId}/design/apply-template`, {
      method: 'POST',
      body: { templateId, variantId: detail.value!.variantId },
    });
    await navigateTo(`/editor/${weddingId}`);
  } catch (err) {
    applyError.value = apiErrorMessage(err);
  } finally {
    applying.value = false;
  }
}
</script>

<template>
  <div v-if="wedding && detail">
    <div class="sticky top-0 z-10 space-y-2 bg-brand-900 px-4 py-3 text-sm text-white">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <NuxtLink :to="`/dashboard/weddings/${weddingId}/templates`" class="underline">← Galeri</NuxtLink>
          <span class="font-semibold">{{ detail.template.name }}</span>
          <span class="text-white/70">{{ detail.template.categoryLabel }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <NuxtLink
            v-for="v in detail.template.variants"
            :key="v.id"
            :to="{ query: { ...route.query, variant: v.id } }"
            replace
            class="flex items-center gap-1 rounded-full border px-2 py-1 text-xs"
            :class="detail.variantId === v.id ? 'border-white' : 'border-white/30 text-white/80'"
          >
            <span class="size-3 rounded-full" :style="{ background: v.theme.colors.primary }" />
            {{ v.name }}
          </NuxtLink>
          <template v-if="confirming">
            <span class="text-white/80">Desain saat ini diganti (tetap ada di riwayat versi).</span>
            <button
              type="button"
              class="rounded-lg bg-white px-3 py-1.5 font-semibold text-brand-900 disabled:opacity-60"
              :disabled="applying"
              @click="apply"
            >
              {{ applying ? 'Memasang…' : 'Ya, pakai' }}
            </button>
            <button type="button" class="underline" :disabled="applying" @click="confirming = false">Batal</button>
          </template>
          <button
            v-else
            type="button"
            class="rounded-lg bg-white px-3 py-1.5 font-semibold text-brand-900"
            @click="confirming = true"
          >
            Pakai template ini
          </button>
        </div>
      </div>
      <p v-if="applyError" class="rounded bg-rose-600 px-2 py-1">{{ applyError }}</p>
    </div>
    <InvitationView :wedding="wedding" :design="detail.document" />
  </div>
</template>
