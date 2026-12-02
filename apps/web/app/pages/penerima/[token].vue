<script setup lang="ts">
import {
  CHECKIN_METHOD_LABELS,
  type CheckinDto,
  type CheckinListResponse,
  type CheckinResultResponse,
  type CheckinSummary,
  checkinCodeFromScan,
  RSVP_LABELS,
  USHER_TOKEN,
  type UsherGuestDto,
  type UsherGuestSearchResponse,
  type UsherMeResponse,
  type UsherRosterEntry,
  type UsherRosterResponse,
} from '@wedding/types';

/**
 * The usher's phone: open the "penerima tamu" link, enter the PIN, then scan guests' QR codes, find
 * them by name or add guests who were not on the list, and note souvenirs and envelopes. Updates
 * from other desks arrive live; without signal, check-ins wait in a queue on the phone.
 */
definePageMeta({ layout: false });
useSeoMeta({ title: 'Penerima tamu', robots: 'noindex, nofollow' });

const route = useRoute();
const api = useApi();
const token = String(route.params.token ?? '');
const validLink = USHER_TOKEN.test(token);
const store = offlineStore(token.slice(0, 12));

type Stage = 'loading' | 'login' | 'ready';
const stage = ref<Stage>('loading');
const me = ref<UsherMeResponse | null>(null);
const summary = ref<CheckinSummary | null>(null);
const settings = computed(() => me.value?.settings ?? { souvenirEnabled: false, souvenirAuto: false, angpaoEnabled: false });

// ------------------------------------------------------------------ login

const pin = ref('');
const loginError = ref('');
const loggingIn = ref(false);

async function login() {
  loginError.value = '';
  loggingIn.value = true;
  try {
    me.value = await api<UsherMeResponse>('/usher/login', { method: 'POST', body: { token, pin: pin.value } });
    summary.value = me.value.summary;
    stage.value = 'ready';
    pin.value = '';
  } catch (err) {
    loginError.value = apiErrorMessage(err, 'PIN salah.');
  } finally {
    loggingIn.value = false;
  }
}

async function logout() {
  scanner.stop();
  await api('/usher/logout', { method: 'POST' }).catch(() => undefined);
  me.value = null;
  stage.value = 'login';
}

/** Any 401 means the link was revoked or expired: back to the PIN form with the reason. */
function handle(err: unknown, fallback?: string): string {
  if (isUnauthorized(err)) {
    scanner.stop();
    stage.value = 'login';
    loginError.value = apiErrorMessage(err);
  }
  return apiErrorMessage(err, fallback);
}

// ------------------------------------------------------------------ offline: roster + queue

const roster = ref<UsherRosterEntry[]>([]);
const queue = ref(store.loadQueue());
const failed = ref<Array<{ label: string; reason: string }>>([]);
const flushing = ref(false);

async function loadRoster() {
  try {
    roster.value = (await api<UsherRosterResponse>('/usher/roster')).guests;
    store.saveRoster(roster.value);
  } catch (err) {
    if (!isOffline(err)) handle(err);
  }
}

function markLocal(guestId: string) {
  const g = roster.value.find((x) => x.id === guestId);
  if (g) g.checkedIn = true;
}

function enqueue(kind: 'checkin' | 'walkin', body: Record<string, unknown>, label: string) {
  queue.value = [...queue.value, { clientRef: String(body.clientRef), kind, body, label, queuedAt: new Date().toISOString() }];
  store.saveQueue(queue.value);
}

/** Sends queued check-ins in order; stops at the first one that still cannot reach the server. */
async function flush() {
  if (flushing.value || !queue.value.length || stage.value !== 'ready') return;
  flushing.value = true;
  try {
    while (queue.value.length) {
      const item = queue.value[0]!;
      try {
        const res = await api<CheckinResultResponse>(item.kind === 'walkin' ? '/usher/walk-ins' : '/usher/checkins', { method: 'POST', body: item.body });
        summary.value = res.summary;
        markLocal(res.checkin.guestId);
      } catch (err) {
        if (isOffline(err) || apiStatus(err) === 429 || (apiStatus(err) ?? 0) >= 500) break;
        if (isUnauthorized(err)) return void handle(err);
        // The server said no (e.g. unknown QR): drop it, but tell the usher.
        failed.value = [...failed.value, { label: item.label, reason: apiErrorMessage(err) }];
      }
      queue.value = queue.value.slice(1);
      store.saveQueue(queue.value);
    }
  } finally {
    flushing.value = false;
  }
}

// ------------------------------------------------------------------ live

const live = useLiveCheckins(() => ({ as: 'usher' }), {
  sync: async () => {
    try {
      const fresh = await api<UsherMeResponse>('/usher/me');
      me.value = fresh;
      summary.value = fresh.summary;
      await flush();
      void loadRoster();
      if (tab.value === 'history') await loadHistory();
    } catch (err) {
      if (!isOffline(err)) handle(err);
    }
  },
  event: (event) => {
    summary.value = event.summary;
    history.value = applyCheckinEvent(history.value, event);
    if (event.type === 'created') markLocal(event.checkin.guestId);
    const open = result.value?.checkin?.guestId;
    if (open && event.type === 'deleted' && event.guestId === open) {
      dismiss();
      notice.value = 'Check-in tamu ini dibatalkan dari perangkat lain.';
    } else if (open && event.type === 'updated' && event.checkin.guestId === open && result.value) {
      result.value = { ...result.value, checkin: event.checkin };
      resetEdit(event.checkin);
    }
  },
  ended: (reason) => {
    scanner.stop();
    me.value = null;
    stage.value = 'login';
    loginError.value = reason;
  },
});
watch(stage, (s) => {
  if (s === 'ready') {
    void live.connect();
    void loadRoster();
  } else live.disconnect();
});

let refreshTimer: ReturnType<typeof setInterval> | undefined;
const onOnline = () => void flush();
onMounted(async () => {
  roster.value = store.loadRoster();
  window.addEventListener('online', onOnline);
  if (!validLink) {
    stage.value = 'login';
    return;
  }
  try {
    me.value = await api<UsherMeResponse>('/usher/me');
    summary.value = me.value.summary;
    stage.value = 'ready';
  } catch {
    stage.value = 'login';
  }
  // Fallback while the live connection is down: retry the queue and refresh totals.
  refreshTimer = setInterval(async () => {
    if (stage.value !== 'ready') return;
    await flush();
    if (live.connected.value) return;
    try {
      summary.value = (await api<UsherMeResponse>('/usher/me')).summary;
    } catch (err) {
      if (!isOffline(err)) handle(err);
    }
  }, 20_000);
});
onBeforeUnmount(() => {
  clearInterval(refreshTimer);
  window.removeEventListener('online', onOnline);
});

// ------------------------------------------------------------------ tabs

type Tab = 'scan' | 'search' | 'walkin' | 'history';
const tab = ref<Tab>('scan');
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'scan', label: 'Pindai QR' },
  { id: 'search', label: 'Cari nama' },
  { id: 'walkin', label: 'Tamu baru' },
  { id: 'history', label: 'Riwayat' },
];
watch(tab, (t) => {
  if (t !== 'scan') scanner.stop();
  if (t === 'history') void loadHistory();
  if (t === 'search') void search();
});

// ------------------------------------------------------------------ result sheet

/** checkin is null for a check-in that is only queued on this phone. */
const result = ref<{ checkin: CheckinDto | null; already: boolean; offlineName?: string } | null>(null);
const notice = ref('');
const busy = ref(false);
const edit = reactive({ pax: 1, souvenirQty: 0, angpaoQty: 0, giftNote: '' });

function resetEdit(c: CheckinDto) {
  Object.assign(edit, { pax: c.pax, souvenirQty: c.souvenirQty, angpaoQty: c.angpaoQty, giftNote: c.giftNote ?? '' });
}

const changes = computed(() => {
  const c = result.value?.checkin;
  if (!c) return {};
  const patch: Record<string, unknown> = {};
  if (edit.pax !== c.pax) patch.pax = edit.pax;
  if (edit.souvenirQty !== c.souvenirQty) patch.souvenirQty = edit.souvenirQty;
  if (edit.angpaoQty !== c.angpaoQty) patch.angpaoQty = edit.angpaoQty;
  if ((edit.giftNote.trim() || null) !== c.giftNote) patch.giftNote = edit.giftNote.trim() || null;
  return patch;
});
const dirty = computed(() => Object.keys(changes.value).length > 0);

function show(res: CheckinResultResponse) {
  result.value = { checkin: res.checkin, already: res.alreadyCheckedIn };
  resetEdit(res.checkin);
  summary.value = res.summary;
  notice.value = '';
  markLocal(res.checkin.guestId);
  navigator.vibrate?.(res.alreadyCheckedIn ? [60, 60, 60] : 80);
}

function dismiss() {
  result.value = null;
  notice.value = '';
  manualCode.value = '';
}

async function save() {
  const c = result.value?.checkin;
  if (!c || !dirty.value) return;
  busy.value = true;
  try {
    const res = await api<CheckinResultResponse>(`/usher/checkins/${c.guestId}`, { method: 'PATCH', body: changes.value });
    show({ ...res, alreadyCheckedIn: result.value!.already });
    notice.value = 'Tersimpan.';
  } catch (err) {
    notice.value = isOffline(err) ? 'Tidak ada sinyal. Perubahan ini belum tersimpan, coba lagi nanti.' : handle(err);
  } finally {
    busy.value = false;
  }
}

async function undo() {
  const c = result.value?.checkin;
  if (!c || !confirm(`Batalkan check-in ${c.guestName}?`)) return;
  busy.value = true;
  try {
    await api(`/usher/checkins/${c.guestId}`, { method: 'DELETE' });
    const g = roster.value.find((x) => x.id === c.guestId);
    if (g) g.checkedIn = false;
    dismiss();
  } catch (err) {
    notice.value = isOffline(err) ? 'Tidak ada sinyal. Coba batalkan lagi nanti.' : handle(err);
  } finally {
    busy.value = false;
  }
}

async function checkIn(input: { code?: string; guestId?: string }) {
  if (busy.value) return;
  busy.value = true;
  notice.value = '';
  const body = { ...input, checkedInAt: new Date().toISOString(), clientRef: newClientRef() };
  try {
    show(await api<CheckinResultResponse>('/usher/checkins', { method: 'POST', body }));
  } catch (err) {
    if (!isOffline(err)) {
      result.value = null;
      notice.value = handle(err, 'QR tidak dikenal.');
      navigator.vibrate?.([200]);
      return;
    }
    // No signal: find the guest in the saved list and keep the check-in for later.
    const code = input.code ? checkinCodeFromScan(input.code) : null;
    const guest = roster.value.find((g) => (input.guestId ? g.id === input.guestId : g.checkinCode === code));
    if (input.code && !guest && roster.value.length) {
      notice.value = 'QR tidak ada di daftar tamu yang tersimpan di HP ini.';
      return;
    }
    enqueue('checkin', body, guest?.name ?? `QR ${code ?? input.code}`);
    result.value = { checkin: null, already: !!guest?.checkedIn, offlineName: guest?.name ?? `QR ${code ?? ''}` };
    if (guest) guest.checkedIn = true;
    navigator.vibrate?.(80);
  } finally {
    busy.value = false;
  }
}

// ------------------------------------------------------------------ scan

const video = ref<HTMLVideoElement | null>(null);
const scanner = useQrScanner(video, (text) => {
  // One guest at a time: ignore the camera while a result is on screen.
  if (result.value || notice.value || busy.value) return;
  void checkIn({ code: text });
});
const manualCode = ref('');

// ------------------------------------------------------------------ search

const query = ref('');
const guests = ref<UsherGuestDto[]>([]);
const searching = ref(false);
const searchOffline = ref(false);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(query, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(search, 300);
});
async function search() {
  searching.value = true;
  try {
    guests.value = (await api<UsherGuestSearchResponse>('/usher/guests', { query: { q: query.value } })).guests;
    searchOffline.value = false;
  } catch (err) {
    if (!isOffline(err)) {
      notice.value = handle(err);
      return;
    }
    const q = query.value.trim().toLowerCase();
    searchOffline.value = true;
    guests.value = roster.value
      .filter((g) => !q || g.name.toLowerCase().includes(q) || g.groupName?.toLowerCase().includes(q))
      .slice(0, 30)
      .map((g) => ({ id: g.id, name: g.name, groupName: g.groupName, maxPax: g.maxPax, rsvp: g.rsvp, checkin: g.checkedIn ? { pax: 0, checkedInAt: '' } : null }));
  } finally {
    searching.value = false;
  }
}
async function checkInGuest(g: UsherGuestDto) {
  await checkIn({ guestId: g.id });
  void search();
}

// ------------------------------------------------------------------ walk-in

const walkIn = reactive({ name: '', groupName: '', pax: 1 });
async function addWalkIn() {
  if (!walkIn.name.trim() || busy.value) return;
  busy.value = true;
  notice.value = '';
  const body = { ...walkIn, checkedInAt: new Date().toISOString(), clientRef: newClientRef() };
  try {
    show(await api<CheckinResultResponse>('/usher/walk-ins', { method: 'POST', body }));
    Object.assign(walkIn, { name: '', groupName: '', pax: 1 });
  } catch (err) {
    if (isOffline(err)) {
      enqueue('walkin', body, walkIn.name.trim());
      result.value = { checkin: null, already: false, offlineName: walkIn.name.trim() };
      Object.assign(walkIn, { name: '', groupName: '', pax: 1 });
    } else notice.value = handle(err);
  } finally {
    busy.value = false;
  }
}

// ------------------------------------------------------------------ history

const history = ref<CheckinDto[]>([]);
async function loadHistory() {
  try {
    const res = await api<CheckinListResponse>('/usher/checkins');
    history.value = res.checkins;
    summary.value = res.summary;
  } catch (err) {
    if (!isOffline(err)) notice.value = handle(err);
  }
}
function reopen(c: CheckinDto) {
  result.value = { checkin: c, already: true };
  resetEdit(c);
}

const rsvpText = (r: { status: keyof typeof RSVP_LABELS; pax: number } | null) =>
  r ? `RSVP: ${RSVP_LABELS[r.status]}${r.status === 'attending' ? ` · ${r.pax} orang` : ''}` : 'Belum RSVP';
const souvenirLeft = computed(() =>
  summary.value?.souvenirStock != null ? summary.value.souvenirStock - summary.value.souvenirGiven : null,
);
</script>

<template>
  <main class="min-h-screen bg-brand-50 text-brand-900">
    <!-- loading -->
    <div v-if="stage === 'loading'" class="flex min-h-screen items-center justify-center text-sm text-brand-500">Memuat…</div>

    <!-- PIN -->
    <div v-else-if="stage === 'login'" class="flex min-h-screen items-center justify-center px-4">
      <form class="w-full max-w-xs space-y-4 rounded-2xl bg-white p-6 text-center shadow-lg" @submit.prevent="login">
        <h1 class="font-serif text-2xl">Penerima tamu</h1>
        <template v-if="validLink">
          <p class="text-sm text-brand-700">Masukkan PIN 6 angka dari mempelai.</p>
          <input
            v-model="pin"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            pattern="\d{6}"
            aria-label="PIN"
            class="w-full rounded-lg border border-brand-300 px-3 py-3 text-center font-mono text-2xl tracking-[0.5em] outline-none focus:border-brand-700"
            @input="pin = pin.replace(/\D/g, '')"
          />
          <p v-if="loginError" class="text-sm text-red-700" role="alert">{{ loginError }}</p>
          <UiButton type="submit" block :loading="loggingIn" :disabled="pin.length !== 6">Masuk</UiButton>
          <p v-if="queue.length" class="text-xs text-amber-800">{{ queue.length }} check-in masih tersimpan di HP ini dan akan dikirim setelah masuk.</p>
        </template>
        <p v-else class="text-sm text-red-700">Link penerima tamu tidak lengkap. Buka lagi link dari mempelai.</p>
      </form>
    </div>

    <!-- ready -->
    <div v-else-if="me" class="mx-auto flex min-h-screen max-w-md flex-col">
      <header class="space-y-2 bg-brand-900 px-4 pt-4 pb-3 text-white">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs opacity-75">{{ me.usher.label }}</p>
            <h1 class="font-serif text-xl">{{ me.wedding.groom }} &amp; {{ me.wedding.bride }}</h1>
          </div>
          <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1 text-[11px] opacity-80" :title="live.connected.value ? 'Update langsung aktif' : 'Menyambung ulang…'">
              <span class="size-2 rounded-full" :class="live.connected.value ? 'animate-pulse bg-green-400' : 'bg-white/40'" />
              {{ live.connected.value ? 'Live' : 'Offline' }}
            </span>
            <button type="button" class="text-xs underline opacity-80" @click="logout">Keluar</button>
          </div>
        </div>
        <div v-if="summary" class="grid grid-cols-3 gap-2 text-center">
          <div class="rounded-lg bg-white/10 py-1.5">
            <p class="text-xl font-bold">{{ summary.checkedIn }}</p>
            <p class="text-[11px] opacity-80">tamu hadir</p>
          </div>
          <div class="rounded-lg bg-white/10 py-1.5">
            <p class="text-xl font-bold">{{ summary.checkedInPax }}</p>
            <p class="text-[11px] opacity-80">orang</p>
          </div>
          <div v-if="settings.souvenirEnabled" class="rounded-lg bg-white/10 py-1.5">
            <p class="text-xl font-bold">{{ souvenirLeft ?? summary.souvenirGiven }}</p>
            <p class="text-[11px] opacity-80">{{ souvenirLeft !== null ? 'souvenir sisa' : 'souvenir keluar' }}</p>
          </div>
          <div v-else class="rounded-lg bg-white/10 py-1.5">
            <p class="text-xl font-bold">{{ summary.guests }}</p>
            <p class="text-[11px] opacity-80">diundang</p>
          </div>
        </div>
      </header>

      <div v-if="queue.length" class="flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-900" role="status">
        <span class="flex-1">{{ queue.length }} check-in menunggu sinyal untuk dikirim.</span>
        <button type="button" class="font-semibold underline" :disabled="flushing" @click="flush">{{ flushing ? 'Mengirim…' : 'Kirim' }}</button>
      </div>
      <div v-if="failed.length" class="space-y-1 bg-red-50 px-4 py-2 text-xs text-red-800" role="alert">
        <p v-for="(f, i) in failed" :key="i">✗ {{ f.label }}: {{ f.reason }}</p>
        <button type="button" class="underline" @click="failed = []">Tutup</button>
      </div>

      <nav class="grid grid-cols-4 border-b border-brand-100 bg-white text-sm" aria-label="Menu penerima tamu">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="border-b-2 px-1 py-2.5"
          :class="tab === t.id ? 'border-brand-700 font-semibold' : 'border-transparent text-brand-500'"
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </nav>

      <section class="flex-1 space-y-4 p-4">
        <!-- scan -->
        <div v-show="tab === 'scan'" class="space-y-3">
          <div class="relative aspect-square overflow-hidden rounded-2xl bg-black">
            <video ref="video" class="size-full object-cover" muted playsinline />
            <div v-if="!scanner.active.value" class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
              <p class="text-sm opacity-80">Arahkan kamera ke QR di HP tamu.</p>
              <UiButton @click="scanner.start()">Nyalakan kamera</UiButton>
            </div>
            <div v-else class="pointer-events-none absolute inset-[18%] rounded-xl border-2 border-white/80" aria-hidden="true" />
          </div>
          <p v-if="scanner.error.value" class="text-sm text-red-700" role="alert">{{ scanner.error.value }}</p>
          <form class="flex gap-2" @submit.prevent="manualCode.trim() && checkIn({ code: manualCode })">
            <input
              v-model="manualCode"
              class="min-w-0 flex-1 rounded-lg border border-brand-300 px-3 py-2 font-mono uppercase outline-none focus:border-brand-700"
              placeholder="Ketik kode di bawah QR"
              aria-label="Kode QR"
            />
            <UiButton type="submit" variant="secondary" :disabled="!manualCode.trim()">Cek</UiButton>
          </form>
        </div>

        <!-- search -->
        <div v-show="tab === 'search'" class="space-y-3">
          <input
            v-model="query"
            type="search"
            class="w-full rounded-lg border border-brand-300 px-3 py-2.5 outline-none focus:border-brand-700"
            placeholder="Cari nama atau grup tamu"
            aria-label="Cari tamu"
          />
          <p v-if="searching" class="text-xs text-brand-500">Mencari…</p>
          <p v-else-if="searchOffline" class="text-xs text-amber-800">Tanpa sinyal: hasil dari daftar tamu yang tersimpan di HP ini.</p>
          <ul class="divide-y divide-brand-100 rounded-xl bg-white">
            <li v-for="g in guests" :key="g.id" class="flex items-center gap-3 px-3 py-2.5">
              <div class="min-w-0 flex-1">
                <p class="truncate font-medium">{{ g.name }}</p>
                <p class="truncate text-xs text-brand-500">{{ g.groupName ? `${g.groupName} · ` : '' }}{{ rsvpText(g.rsvp) }}</p>
              </div>
              <span v-if="g.checkin" class="shrink-0 text-xs text-green-700">✓ {{ g.checkin.checkedInAt ? checkinTime(g.checkin.checkedInAt) : 'hadir' }}</span>
              <UiButton v-else variant="secondary" :disabled="busy" @click="checkInGuest(g)">Hadir</UiButton>
            </li>
            <li v-if="!guests.length && !searching" class="px-3 py-4 text-center text-sm text-brand-500">Tidak ada tamu yang cocok.</li>
          </ul>
        </div>

        <!-- walk-in -->
        <form v-show="tab === 'walkin'" class="space-y-3 rounded-xl bg-white p-4" @submit.prevent="addWalkIn">
          <p class="text-sm text-brand-700">Untuk tamu yang tidak ada di daftar. Tamu akan ditambahkan ke daftar dan langsung tercatat hadir.</p>
          <UiTextField v-model="walkIn.name" label="Nama tamu" />
          <UiTextField v-model="walkIn.groupName" label="Grup / keterangan (opsional)" placeholder="mis. Teman kantor" />
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium">Jumlah orang</span>
            <div class="flex items-center gap-3">
              <button type="button" class="size-9 rounded-full border border-brand-300" :disabled="walkIn.pax <= 1" aria-label="Kurangi" @click="walkIn.pax--">−</button>
              <output class="w-6 text-center font-bold">{{ walkIn.pax }}</output>
              <button type="button" class="size-9 rounded-full border border-brand-300" :disabled="walkIn.pax >= 50" aria-label="Tambah" @click="walkIn.pax++">+</button>
            </div>
          </div>
          <UiButton type="submit" block :loading="busy" :disabled="!walkIn.name.trim()">Catat hadir</UiButton>
        </form>

        <!-- history -->
        <div v-show="tab === 'history'" class="space-y-2">
          <div class="flex justify-end"><UiButton variant="ghost" @click="loadHistory">Muat ulang</UiButton></div>
          <ul class="divide-y divide-brand-100 rounded-xl bg-white">
            <li v-for="c in history" :key="c.guestId">
              <button type="button" class="flex w-full items-center gap-3 px-3 py-2.5 text-left" @click="reopen(c)">
                <span class="w-12 shrink-0 text-xs text-brand-500">{{ checkinTime(c.checkedInAt) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-medium">{{ c.guestName }}</span>
                  <span class="block truncate text-xs text-brand-500">
                    {{ c.pax }} orang · {{ CHECKIN_METHOD_LABELS[c.method] }}{{ c.by ? ` · ${c.by}` : '' }}{{ c.souvenirQty ? ` · 🎁 ${c.souvenirQty}` : '' }}{{ c.angpaoQty ? ` · ✉ ${c.angpaoQty}` : '' }}
                  </span>
                </span>
              </button>
            </li>
            <li v-if="!history.length" class="px-3 py-4 text-center text-sm text-brand-500">Belum ada tamu yang hadir.</li>
          </ul>
          <ul v-if="queue.length" class="divide-y divide-amber-100 rounded-xl bg-amber-50 text-sm">
            <li v-for="q in queue" :key="q.clientRef" class="flex gap-3 px-3 py-2">
              <span class="w-12 shrink-0 text-xs text-amber-800">{{ checkinTime(q.queuedAt) }}</span>
              <span class="flex-1">{{ q.label }} <span class="text-xs text-amber-800">· menunggu sinyal</span></span>
            </li>
          </ul>
        </div>

        <p v-if="notice && !result" class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {{ notice }}
          <button type="button" class="ml-2 underline" @click="dismiss">Tutup</button>
        </p>
      </section>

      <!-- result sheet -->
      <div v-if="result" class="fixed inset-0 z-20 flex items-end justify-center bg-black/40" @click.self="dismiss">
        <div class="max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="result-name">
          <!-- queued offline -->
          <template v-if="!result.checkin">
            <p class="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900">
              {{ result.already ? 'Sudah tercatat hadir sebelumnya (data di HP ini)' : 'Tersimpan di HP · dikirim saat ada sinyal' }}
            </p>
            <h2 id="result-name" class="font-serif text-2xl">{{ result.offlineName }}</h2>
            <p class="text-sm text-brand-500">Souvenir dan amplop bisa dicatat dari Riwayat setelah sinyal kembali.</p>
            <UiButton block @click="dismiss">{{ tab === 'scan' ? 'Pindai berikutnya' : 'Selesai' }}</UiButton>
          </template>

          <template v-else>
            <p class="rounded-lg px-3 py-2 text-sm font-semibold" :class="result.already ? 'bg-amber-100 text-amber-900' : 'bg-green-100 text-green-900'">
              {{ result.already ? `Sudah hadir pukul ${checkinTime(result.checkin.checkedInAt)}` : '✓ Tercatat hadir' }}
            </p>
            <div>
              <h2 id="result-name" class="font-serif text-2xl">{{ result.checkin.guestName }}</h2>
              <p class="text-sm text-brand-500">
                {{ result.checkin.groupName ? `${result.checkin.groupName} · ` : '' }}{{ rsvpText(result.checkin.rsvp) }} · jatah {{ result.checkin.maxPax }}
              </p>
            </div>

            <div class="divide-y divide-brand-100 rounded-xl bg-brand-50">
              <div class="flex items-center justify-between px-3 py-2">
                <span class="text-sm font-medium">Jumlah yang datang</span>
                <div class="flex items-center gap-3">
                  <button type="button" class="size-9 rounded-full border border-brand-300 bg-white" :disabled="edit.pax <= 1" aria-label="Kurangi orang" @click="edit.pax--">−</button>
                  <output class="w-6 text-center text-lg font-bold">{{ edit.pax }}</output>
                  <button type="button" class="size-9 rounded-full border border-brand-300 bg-white" :disabled="edit.pax >= 50" aria-label="Tambah orang" @click="edit.pax++">+</button>
                </div>
              </div>
              <div v-if="settings.souvenirEnabled" class="flex items-center justify-between px-3 py-2">
                <span class="text-sm font-medium">🎁 Souvenir diberikan</span>
                <div class="flex items-center gap-3">
                  <button type="button" class="size-9 rounded-full border border-brand-300 bg-white" :disabled="edit.souvenirQty <= 0" aria-label="Kurangi souvenir" @click="edit.souvenirQty--">−</button>
                  <output class="w-6 text-center text-lg font-bold">{{ edit.souvenirQty }}</output>
                  <button type="button" class="size-9 rounded-full border border-brand-300 bg-white" :disabled="edit.souvenirQty >= 50" aria-label="Tambah souvenir" @click="edit.souvenirQty++">+</button>
                </div>
              </div>
              <div v-if="settings.angpaoEnabled" class="flex items-center justify-between px-3 py-2">
                <span class="text-sm font-medium">✉ Amplop diterima</span>
                <div class="flex items-center gap-3">
                  <button type="button" class="size-9 rounded-full border border-brand-300 bg-white" :disabled="edit.angpaoQty <= 0" aria-label="Kurangi amplop" @click="edit.angpaoQty--">−</button>
                  <output class="w-6 text-center text-lg font-bold">{{ edit.angpaoQty }}</output>
                  <button type="button" class="size-9 rounded-full border border-brand-300 bg-white" :disabled="edit.angpaoQty >= 50" aria-label="Tambah amplop" @click="edit.angpaoQty++">+</button>
                </div>
              </div>
              <div v-if="settings.angpaoEnabled" class="px-3 py-2">
                <input
                  v-model="edit.giftNote"
                  maxlength="200"
                  class="w-full rounded-lg border border-brand-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-700"
                  placeholder="Kado / catatan (opsional)"
                  aria-label="Kado atau catatan"
                />
              </div>
            </div>
            <p v-if="edit.pax > result.checkin.maxPax" class="text-xs text-amber-800">Melebihi jatah undangan ({{ result.checkin.maxPax }} orang).</p>
            <p v-if="notice" class="text-sm" :class="notice === 'Tersimpan.' ? 'text-green-700' : 'text-red-700'" role="status">{{ notice }}</p>
            <UiButton v-if="dirty" block :loading="busy" @click="save">Simpan</UiButton>
            <UiButton v-else block @click="dismiss">{{ tab === 'scan' ? 'Pindai berikutnya' : 'Selesai' }}</UiButton>
            <button type="button" class="w-full text-center text-sm text-red-700 underline" :disabled="busy" @click="undo">Batalkan check-in</button>
          </template>
        </div>
      </div>
    </div>
  </main>
</template>
