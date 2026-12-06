<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();
const notFound = computed(() => props.error.statusCode === 404);
/** An invitation past its active period (without Simpan Selamanya). */
const ended = computed(() => props.error.statusCode === 410);
/** The API did not answer (restarting, down): the auth middleware sends the page to retry. */
const offline = computed(() => props.error.statusCode === 503);

useHead({
  title: notFound.value
    ? 'Tidak ditemukan'
    : ended.value
      ? 'Undangan sudah berakhir'
      : offline.value
        ? 'Server tidak bisa dihubungi'
        : 'Terjadi kesalahan',
});

/** Where to go once the API is back: the page that failed (only same-site paths). */
function retryPath(): string {
  let data: unknown = props.error.data;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      data = undefined;
    }
  }
  const retry = (data as { retry?: unknown } | undefined)?.retry;
  return safeRedirect(retry ?? (import.meta.client ? location.pathname + location.search : undefined));
}

/**
 * A full page load, not clearError(): the failed page is still the router's current route, so
 * navigating "back" to it would skip the auth middleware and show it without asking who is logged in.
 */
function retry() {
  window.location.assign(retryPath());
}

// While the server is unreachable, ask it every few seconds and carry on by itself once it answers
// (a 401 also counts: the API is up, the auth middleware then decides).
const api = useApi();
const checking = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  if (!offline.value) return;
  let tries = 0;
  timer = setInterval(async () => {
    if (checking.value) return;
    if (++tries > 40) {
      clearInterval(timer);
      return;
    }
    checking.value = true;
    try {
      await api('/auth/me');
      retry();
    } catch (err) {
      const status = apiStatus(err);
      if (status !== undefined && status < 500) retry();
    } finally {
      checking.value = false;
    }
  }, 3000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <main class="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
    <p v-if="!ended" class="font-serif text-6xl text-brand-300">{{ error.statusCode }}</p>
    <h1 class="font-serif text-2xl text-brand-900">
      <template v-if="notFound">Halaman tidak ditemukan</template>
      <template v-else-if="ended">Undangan sudah berakhir</template>
      <template v-else-if="offline">Server sedang tidak bisa dihubungi</template>
      <template v-else>Terjadi kesalahan</template>
    </h1>
    <p class="max-w-sm text-brand-700">
      <template v-if="ended">
        Masa aktif undangan ini sudah selesai. Terima kasih atas doa dan kehadiran Bapak/Ibu/Saudara/i.
      </template>
      <template v-else-if="notFound">
        Undangan atau halaman yang kamu cari tidak ada, belum dipublikasikan, atau alamatnya sudah berubah.
      </template>
      <template v-else-if="offline">
        Mungkin server sedang dimulai ulang. Kamu tidak keluar dari akun; halaman ini akan terbuka sendiri begitu
        server kembali.
      </template>
      <template v-else>Coba muat ulang halaman ini beberapa saat lagi.</template>
    </p>
    <p v-if="offline" class="text-sm text-brand-500" aria-live="polite">
      {{ checking ? 'Memeriksa server…' : 'Menunggu server…' }}
    </p>
    <button
      v-if="offline"
      type="button"
      class="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
      @click="retry"
    >
      Coba lagi
    </button>
    <button
      v-else
      type="button"
      class="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
      @click="clearError({ redirect: '/' })"
    >
      Kembali ke beranda
    </button>
  </main>
</template>
