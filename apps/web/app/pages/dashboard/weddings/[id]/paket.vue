<script setup lang="ts">
import {
  ADDON_INFO,
  ADDONS,
  type AddonId,
  type BillingResponse,
  type CheckoutResponse,
  formatEventDate,
  formatRupiah,
  ORDER_STATUS_LABELS,
  type OrderDto,
  type OrderResponse,
  PLANS,
  planRank,
  quoteOrder,
  WEDDING_PLANS,
  type WeddingPlan,
  type WeddingResponse,
} from '@wedding/types';

/**
 * Plans and add-ons for one invitation, paid through the Midtrans popup. After paying (or coming
 * back from the payment page with ?order=) the order is checked every few seconds until it settles.
 */
const wedding = useWedding();
const api = useApi();
const route = useRoute();
const router = useRouter();
const { pay } = useSnap();

const { data, refresh } = await useAsyncData(`billing:${wedding.value.id}`, () =>
  api<BillingResponse>(`/weddings/${wedding.value.id}/billing`),
);
const billing = computed(() => data.value?.billing);
const current = computed(() => billing.value?.plan ?? null);
/** The smallest plan the current design fits in (video, gallery size, amplop digital). */
const fits = computed(() => data.value?.requiredPlan ?? 'basic');

const plan = ref<WeddingPlan | undefined>(undefined);
const addons = ref<AddonId[]>([]);
const quote = computed(() =>
  billing.value ? quoteOrder(billing.value, { plan: plan.value, addons: addons.value }) : { error: '' },
);
const canBuyAddons = computed(() => Boolean(current.value || plan.value));
const addonChoices = computed(() => ADDONS.filter((id) => !(id === 'keep-forever' && billing.value?.keepForever)));

function choose(id: WeddingPlan) {
  if (planRank(id) <= planRank(current.value)) return;
  plan.value = plan.value === id ? undefined : id;
}
function priceFor(id: WeddingPlan): number {
  return PLANS[id].price - (current.value ? PLANS[current.value].price : 0);
}

const busy = ref(false);
const message = ref<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
const watching = ref<OrderDto | null>(null);

async function checkout() {
  if (!('items' in quote.value) || busy.value) return;
  busy.value = true;
  message.value = null;
  try {
    const res = await api<CheckoutResponse>(`/weddings/${wedding.value.id}/checkout`, {
      method: 'POST',
      body: { plan: plan.value, addons: addons.value },
    });
    const result = await pay(res.snapToken, res.redirectUrl);
    if (result === 'closed') {
      message.value = { tone: 'info', text: 'Pembayaran belum selesai. Tagihan tetap bisa dibayar sampai kedaluwarsa.' };
      await refresh();
      return;
    }
    if (result === 'error') {
      message.value = { tone: 'error', text: 'Pembayaran gagal. Coba lagi atau pilih metode lain.' };
      return;
    }
    await follow(res.order.code);
  } catch (err) {
    message.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    busy.value = false;
  }
}

/** Asks for the order every 3 s (up to ~3 minutes) until it is no longer waiting. */
async function follow(code: string) {
  for (let i = 0; i < 60; i++) {
    let order: OrderDto;
    try {
      order = (await api<OrderResponse>(`/orders/${encodeURIComponent(code)}`)).order;
    } catch (err) {
      message.value = { tone: 'error', text: apiErrorMessage(err) };
      return;
    }
    watching.value = order;
    if (order.status === 'paid') {
      plan.value = undefined;
      addons.value = [];
      message.value = { tone: 'success', text: 'Pembayaran diterima. Terima kasih!' };
      const [, res] = await Promise.all([refresh(), api<WeddingResponse>(`/weddings/${wedding.value.id}`)]);
      wedding.value = res.wedding;
      watching.value = null;
      return;
    }
    if (order.status !== 'pending') {
      message.value = { tone: 'error', text: `Pesanan ${order.code}: ${ORDER_STATUS_LABELS[order.status]}.` };
      watching.value = null;
      await refresh();
      return;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  watching.value = null;
  message.value = {
    tone: 'info',
    text: 'Pembayaran belum kami terima. Kalau sudah membayar, muat ulang halaman ini beberapa menit lagi.',
  };
  await refresh();
}

onMounted(() => {
  // Back from the payment page (or a payment link in the e-mail): follow that order.
  const code = route.query.order;
  if (typeof code === 'string' && code) {
    router.replace({ query: {} });
    void follow(code);
  }
});

const pendingOrder = computed(() => data.value?.orders.find((o) => o.status === 'pending'));
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const formatDate = (iso: string) => dateTime.format(new Date(iso));
const PAYMENT_LABELS: Record<string, string> = {
  qris: 'QRIS',
  bank_transfer: 'Transfer VA',
  echannel: 'Mandiri Bill',
  permata_va: 'Permata VA',
  gopay: 'GoPay',
  shopeepay: 'ShopeePay',
  credit_card: 'Kartu',
};
</script>

<template>
  <div class="space-y-6">
    <UiAlert v-if="message" :tone="message.tone">{{ message.text }}</UiAlert>
    <UiAlert v-if="watching" tone="info">
      <span class="inline-flex items-center gap-2">
        <span class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
        Menunggu konfirmasi pembayaran {{ watching.code }}…
      </span>
    </UiAlert>

    <section v-if="billing" class="space-y-2 rounded-2xl border border-brand-100 bg-white p-6">
      <h2 class="text-lg font-semibold text-brand-900">Paket undangan</h2>
      <p v-if="!current" class="text-sm text-brand-700">
        Kamu bisa mendesain dan melihat pratinjau gratis. Pilih paket untuk mempublikasikan undangan.
      </p>
      <p v-else class="text-sm text-brand-700">
        Paket aktif: <span class="font-semibold text-brand-900">{{ PLANS[current].name }}</span>
        <template v-if="billing.activeUntil"> · aktif sampai {{ formatEventDate(billing.activeUntil) }}</template>
        <template v-else> · masa aktif dihitung dari tanggal acara</template>
        <template v-if="billing.keepForever"> · disimpan selamanya</template>
      </p>
      <WeddingLifecycleNote :link-to-paket="false" />
      <UiAlert v-if="data?.issues.length" tone="error">
        Desain sekarang melebihi isi paket {{ PLANS[current!].name }}, jadi perubahan desain belum bisa disimpan:
        <ul class="mt-2 list-disc pl-5">
          <li v-for="issue in data.issues" :key="issue">{{ issue }}</li>
        </ul>
        <p class="mt-2">Upgrade paket di bawah, atau sesuaikan desainnya di editor.</p>
      </UiAlert>
      <p v-else-if="!current && fits !== 'basic'" class="text-sm text-brand-700">
        Desain kamu sekarang memakai fitur paket <span class="font-semibold text-brand-900">{{ PLANS[fits].name }}</span>
        (video latar, amplop digital, atau galeri yang lebih besar). Paket di bawahnya tetap bisa dipilih, tapi desain
        perlu disesuaikan sebelum dipublikasikan.
      </p>
      <p v-if="current === 'exclusive'" class="text-sm text-brand-500">
        Ini paket tertinggi. Kamu masih bisa menambah add-on di bawah.
      </p>
    </section>

    <section aria-label="Pilih paket" class="grid gap-4 md:grid-cols-3">
      <button
        v-for="id in WEDDING_PLANS"
        :key="id"
        type="button"
        class="flex flex-col gap-3 rounded-2xl border bg-white p-5 text-left transition outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
        :class="[
          plan === id ? 'border-brand-700 ring-2 ring-brand-700' : 'border-brand-100 hover:border-brand-300',
          planRank(id) <= planRank(current) ? 'cursor-default opacity-70' : '',
        ]"
        :aria-pressed="plan === id"
        :disabled="planRank(id) <= planRank(current)"
        @click="choose(id)"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-base font-semibold text-brand-900">{{ PLANS[id].name }}</span>
          <span v-if="current === id" class="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Aktif</span>
          <span
            v-else-if="id === fits && planRank(id) > planRank(current)"
            class="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700"
          >
            Cocok dengan desainmu
          </span>
          <span v-else-if="id === 'premium' && !current" class="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
            Paling laris
          </span>
        </div>
        <p class="text-2xl font-semibold text-brand-900">
          <template v-if="planRank(id) > planRank(current)">
            {{ formatRupiah(priceFor(id)) }}
            <span v-if="current" class="block text-xs font-normal text-brand-500">selisih upgrade dari {{ PLANS[current].name }}</span>
          </template>
          <template v-else>{{ formatRupiah(PLANS[id].price) }}</template>
        </p>
        <p v-if="planRank(id) > planRank(current) && planRank(id) < planRank(fits)" class="text-xs text-amber-700">
          Desain perlu disesuaikan dulu untuk paket ini
        </p>
        <ul class="space-y-1.5 text-sm text-brand-700">
          <li v-for="f in PLANS[id].features" :key="f" class="flex gap-2">
            <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />{{ f }}
          </li>
        </ul>
      </button>
    </section>

    <section class="space-y-3 rounded-2xl border border-brand-100 bg-white p-6">
      <h2 class="text-lg font-semibold text-brand-900">Add-on</h2>
      <p v-if="!canBuyAddons" class="text-sm text-brand-500">Pilih paket dulu untuk menambah add-on.</p>
      <label
        v-for="id in addonChoices"
        :key="id"
        class="flex items-start gap-3 rounded-lg p-2"
        :class="canBuyAddons ? 'cursor-pointer hover:bg-brand-50' : 'opacity-50'"
      >
        <input v-model="addons" type="checkbox" :value="id" :disabled="!canBuyAddons" class="mt-1 size-4 accent-brand-700" />
        <span class="flex-1">
          <span class="flex justify-between gap-3 text-sm font-semibold text-brand-900">
            {{ ADDON_INFO[id].name }} <span>{{ formatRupiah(ADDON_INFO[id].price) }}</span>
          </span>
          <span class="block text-sm text-brand-700">{{ ADDON_INFO[id].description }}</span>
        </span>
      </label>
      <p v-if="billing?.keepForever" class="text-sm text-emerald-700">Simpan Selamanya sudah aktif.</p>
    </section>

    <section class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-100 bg-white p-6">
      <div>
        <p class="text-sm text-brand-500">Total</p>
        <p class="text-2xl font-semibold text-brand-900">{{ 'amount' in quote ? formatRupiah(quote.amount) : '—' }}</p>
        <p v-if="'error' in quote && quote.error && (plan || addons.length)" class="text-sm text-rose-700">{{ quote.error }}</p>
      </div>
      <div class="space-y-1 text-right">
        <UiButton :loading="busy" :disabled="!('items' in quote) || !!watching" @click="checkout">Bayar sekarang</UiButton>
        <p class="text-xs text-brand-500">QRIS, transfer bank (VA), GoPay. Diproses oleh Midtrans.</p>
        <p class="text-xs text-brand-500">
          Dengan membayar, kamu setuju dengan
          <NuxtLink to="/syarat-ketentuan" target="_blank" class="underline">Syarat &amp; Ketentuan</NuxtLink> dan
          <NuxtLink to="/kebijakan-refund" target="_blank" class="underline">Kebijakan Refund</NuxtLink>.
        </p>
      </div>
    </section>

    <section v-if="data?.orders.length" class="space-y-3 rounded-2xl border border-brand-100 bg-white p-6">
      <h2 class="text-lg font-semibold text-brand-900">Riwayat pesanan</h2>
      <p v-if="pendingOrder" class="text-sm text-brand-700">
        Ada tagihan menunggu dibayar sampai {{ formatDate(pendingOrder.expiresAt) }}. Klik "Bayar sekarang" dengan
        pilihan yang sama untuk membukanya lagi.
      </p>
      <ul class="divide-y divide-brand-100 text-sm">
        <li v-for="o in data.orders" :key="o.code" class="flex flex-wrap items-baseline justify-between gap-2 py-3">
          <span class="min-w-0">
            <span class="font-semibold text-brand-900">{{ o.items.map((i) => i.name).join(', ') }}</span>
            <span class="block text-brand-500">
              {{ o.code }} · {{ formatDate(o.createdAt) }}
              <template v-if="o.paymentType"> · {{ PAYMENT_LABELS[o.paymentType] ?? o.paymentType }}</template>
            </span>
          </span>
          <span class="text-right">
            <span class="block font-semibold text-brand-900">{{ formatRupiah(o.amount) }}</span>
            <span :class="o.status === 'paid' ? 'text-emerald-700' : o.status === 'pending' ? 'text-amber-700' : 'text-brand-500'">
              {{ ORDER_STATUS_LABELS[o.status] }}
            </span>
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>
