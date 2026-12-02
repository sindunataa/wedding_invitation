<script setup lang="ts">
import { type CheckinPassResponse, checkinCodeFromScan } from '@wedding/types';

/** What a guest sees when their own QR is opened by a phone camera: the pass, to show the usher. */
definePageMeta({ layout: false });

const route = useRoute();
const api = useApi();
const code = checkinCodeFromScan(String(route.params.code ?? ''));

const { data: pass } = await useAsyncData(`checkin-pass:${code ?? '-'}`, () =>
  code
    ? api<CheckinPassResponse>(`/public/checkin-pass/${code}`)
        .then((r) => r.pass)
        .catch(() => null)
    : Promise.resolve(null),
);

const origin = useRequestURL().origin;
const qrText = computed(() => (code ? checkinPassUrl(origin, code) : ''));
useSeoMeta({ title: pass.value ? `QR hadir · ${pass.value.guestName}` : 'QR hadir', robots: 'noindex, nofollow' });
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-brand-50 px-4 py-10">
    <div v-if="pass && code" class="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 text-center shadow-lg">
      <p class="text-sm text-brand-500">Pernikahan {{ pass.wedding.groom }} &amp; {{ pass.wedding.bride }}</p>
      <h1 class="font-serif text-3xl text-brand-900">{{ pass.guestName }}</h1>
      <div class="mx-auto w-64 rounded-xl border border-brand-100 bg-white p-2">
        <CheckinQr :text="qrText" :label="`QR hadir untuk ${pass.guestName}`" />
      </div>
      <p class="font-mono tracking-widest text-brand-700">{{ code.replace(/(.{4})(?=.)/g, '$1 ') }}</p>
      <p v-if="pass.checkedInAt" class="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
        ✓ Sudah tercatat hadir pukul {{ checkinTime(pass.checkedInAt) }}. Selamat menikmati acara!
      </p>
      <p v-else class="text-sm text-brand-700">
        Tunjukkan QR ini kepada penerima tamu di lokasi acara<template v-if="pass.maxPax > 1"> (untuk {{ pass.maxPax }} orang)</template>.
      </p>
      <div class="flex justify-center gap-2">
        <UiButton variant="secondary" @click="downloadCheckinQr(qrText, `QR hadir ${pass.guestName}`)">Simpan QR</UiButton>
        <NuxtLink :to="`/${pass.wedding.slug}`" class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100">
          Lihat undangan
        </NuxtLink>
      </div>
    </div>
    <div v-else class="max-w-sm space-y-2 text-center">
      <h1 class="font-serif text-2xl text-brand-900">QR tidak dikenal</h1>
      <p class="text-sm text-brand-700">Pastikan QR yang dibuka berasal dari undangan pribadi Anda.</p>
    </div>
  </main>
</template>
