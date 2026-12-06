<script setup lang="ts">
/** Contact details (NUXT_PUBLIC_BUSINESS_*). Payment gateways check that a website shows them. */
const business = useBusiness();
const hasAny = computed(() => Boolean(business.email || business.whatsapp || business.address));
</script>

<template>
  <SiteInfoPage title="Kontak">
    <p>
      Ada pertanyaan tentang undangan, pembayaran, atau refund? Hubungi {{ business.name }}. Sertakan kode pesanan
      (contoh: UND-AB12CD34) bila menyangkut pembayaran.
    </p>
    <dl v-if="hasAny" class="space-y-3 rounded-2xl border border-brand-100 bg-white p-5">
      <div v-if="business.email">
        <dt class="text-sm text-brand-500">Email</dt>
        <dd><a :href="`mailto:${business.email}`">{{ business.email }}</a></dd>
      </div>
      <div v-if="business.whatsapp">
        <dt class="text-sm text-brand-500">WhatsApp</dt>
        <dd><a :href="business.whatsappUrl" target="_blank" rel="noopener">+{{ business.whatsapp }}</a></dd>
      </div>
      <div v-if="business.address">
        <dt class="text-sm text-brand-500">Alamat</dt>
        <dd>{{ business.address }}</dd>
      </div>
    </dl>
    <UiAlert v-else tone="error">Kontak belum diatur (NUXT_PUBLIC_BUSINESS_EMAIL / _WHATSAPP / _ADDRESS).</UiAlert>
    <p class="text-sm">Kami membalas pada hari kerja, biasanya dalam 1×24 jam.</p>
  </SiteInfoPage>
</template>
