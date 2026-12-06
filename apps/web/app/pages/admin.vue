<script setup lang="ts">
import {
  type AdminOrdersResponse,
  formatRupiah,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  type OrderStatus,
} from '@wedding/types';

/** Back office: every order (admins listed in ADMIN_EMAILS only). */
definePageMeta({ middleware: 'auth' });
useHead({ title: 'Admin · Pesanan', meta: [{ name: 'robots', content: 'noindex' }] });

const api = useApi();
const config = useRuntimeConfig();
const status = ref<OrderStatus | ''>('');
const q = ref('');
const search = ref('');
const page = ref(1);

const { data, error, pending } = await useAsyncData(
  'admin-orders',
  () =>
    api<AdminOrdersResponse>('/admin/orders', {
      query: { status: status.value || undefined, q: search.value || undefined, page: page.value },
    }),
  { watch: [status, search, page] },
);
const forbidden = computed(() => apiStatus(error.value) === 403);
const pages = computed(() => (data.value ? Math.max(1, Math.ceil(data.value.total / data.value.pageSize)) : 1));

watch([status, search], () => (page.value = 1));
function submit() {
  search.value = q.value.trim();
}

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const when = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');
const tone: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-800',
  expired: 'bg-brand-100 text-brand-700',
  failed: 'bg-rose-100 text-rose-800',
  refunded: 'bg-sky-100 text-sky-800',
};
</script>

<template>
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-serif text-3xl text-brand-900">Pesanan</h1>
      <NuxtLink to="/dashboard" class="text-sm text-brand-500 underline hover:text-brand-900">Dashboard</NuxtLink>
    </div>

    <UiAlert v-if="forbidden" tone="error">Halaman ini khusus admin (ADMIN_EMAILS di .env API).</UiAlert>
    <UiAlert v-else-if="error" tone="error">{{ apiErrorMessage(error) }}</UiAlert>

    <template v-if="data">
      <div class="grid gap-4 sm:grid-cols-3">
        <div class="rounded-2xl border border-brand-100 bg-white p-5">
          <p class="text-sm text-brand-500">Lunas bulan ini</p>
          <p class="text-2xl font-semibold text-brand-900">{{ formatRupiah(data.summary.paidThisMonth.amount) }}</p>
          <p class="text-sm text-brand-500">{{ data.summary.paidThisMonth.count }} pesanan</p>
        </div>
        <div class="rounded-2xl border border-brand-100 bg-white p-5">
          <p class="text-sm text-brand-500">Menunggu pembayaran</p>
          <p class="text-2xl font-semibold text-brand-900">{{ data.summary.pending }}</p>
        </div>
        <div class="rounded-2xl border border-brand-100 bg-white p-5 text-sm text-brand-700">
          Refund dibuat di dashboard Midtrans (Transactions → Refund); statusnya ikut berubah di sini lewat webhook.
        </div>
      </div>

      <form class="flex flex-wrap items-end gap-3" @submit.prevent="submit">
        <label class="space-y-1 text-sm">
          <span class="block text-brand-500">Status</span>
          <select v-model="status" class="rounded-lg border border-brand-300 bg-white px-3 py-2">
            <option value="">Semua</option>
            <option v-for="s in ORDER_STATUSES" :key="s" :value="s">{{ ORDER_STATUS_LABELS[s] }}</option>
          </select>
        </label>
        <label class="min-w-56 flex-1 space-y-1 text-sm">
          <span class="block text-brand-500">Cari kode, email, atau judul undangan</span>
          <input v-model="q" type="search" class="w-full rounded-lg border border-brand-300 bg-white px-3 py-2" />
        </label>
        <UiButton type="submit" variant="secondary" :loading="pending">Cari</UiButton>
      </form>

      <div class="overflow-x-auto rounded-2xl border border-brand-100 bg-white">
        <table class="w-full text-left text-sm">
          <thead class="bg-brand-50 text-brand-500">
            <tr>
              <th class="px-4 py-3 font-semibold">Pesanan</th>
              <th class="px-4 py-3 font-semibold">Pembeli</th>
              <th class="px-4 py-3 font-semibold">Undangan</th>
              <th class="px-4 py-3 font-semibold">Isi</th>
              <th class="px-4 py-3 text-right font-semibold">Total</th>
              <th class="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-brand-100">
            <tr v-for="o in data.orders" :key="o.code" class="align-top">
              <td class="px-4 py-3">
                <p class="font-mono font-semibold text-brand-900">{{ o.code }}</p>
                <p class="text-xs text-brand-500">{{ when(o.createdAt) }}</p>
              </td>
              <td class="px-4 py-3">
                <template v-if="o.buyer">
                  <p class="text-brand-900">{{ o.buyer.name }}</p>
                  <p class="text-xs text-brand-500">{{ o.buyer.email }}</p>
                </template>
                <span v-else class="text-brand-500">(akun dihapus)</span>
              </td>
              <td class="px-4 py-3">
                <a
                  v-if="o.wedding"
                  :href="`${config.public.siteUrl}/${o.wedding.slug}`"
                  target="_blank"
                  rel="noopener"
                  class="text-brand-900 underline"
                >{{ o.wedding.title }}</a>
                <span v-else class="text-brand-500">(dihapus)</span>
              </td>
              <td class="px-4 py-3 text-brand-700">
                <p v-for="i in o.items" :key="i.sku">{{ i.name }}</p>
              </td>
              <td class="px-4 py-3 text-right font-semibold text-brand-900">{{ formatRupiah(o.amount) }}</td>
              <td class="px-4 py-3">
                <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="tone[o.status]">
                  {{ ORDER_STATUS_LABELS[o.status] }}
                </span>
                <p v-if="o.paidAt" class="mt-1 text-xs text-brand-500">{{ when(o.paidAt) }} · {{ o.paymentType ?? '?' }}</p>
              </td>
            </tr>
            <tr v-if="!data.orders.length">
              <td colspan="6" class="px-4 py-8 text-center text-brand-500">Tidak ada pesanan.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="pages > 1" class="flex items-center justify-center gap-3 text-sm">
        <UiButton variant="ghost" :disabled="page <= 1" @click="page--">← Sebelumnya</UiButton>
        <span class="text-brand-500">Halaman {{ page }} dari {{ pages }} · {{ data.total }} pesanan</span>
        <UiButton variant="ghost" :disabled="page >= pages" @click="page++">Berikutnya →</UiButton>
      </div>
    </template>
  </main>
</template>
