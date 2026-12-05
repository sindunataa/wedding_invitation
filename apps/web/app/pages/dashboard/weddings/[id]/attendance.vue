<script setup lang="ts">
import {
  planAllows,
  CHECKIN_METHOD_LABELS,
  type CheckinDto,
  type CheckinListResponse,
  type CheckinResultResponse,
  type CheckinSettingsResponse,
  type CreateUsherAccessResponse,
  type GuestDto,
  type GuestListResponse,
  RSVP_LABELS,
  type ScreenLinkResponse,
  type UsherAccessListResponse,
} from '@wedding/types';

/**
 * Wedding-day attendance: how many guests arrived, the links ushers use to scan QR codes, and the
 * check-in list (the couple can also check guests in or undo a mistake here).
 */
const wedding = useWedding();
/** The guest book (ushers, QR check-in, welcome screen) comes with Eksklusif. */
const checkinAllowed = computed(() => planAllows(wedding.value.plan, 'checkin'));
const api = useApi();
const config = useRuntimeConfig();
const base = computed(() => `/weddings/${wedding.value.id}`);

const { data, refresh } = await useAsyncData(`checkins:${wedding.value.id}`, () => api<CheckinListResponse>(`${base.value}/checkins`));
const { data: ushers, refresh: refreshUshers } = await useAsyncData(`ushers:${wedding.value.id}`, () =>
  api<UsherAccessListResponse>(`${base.value}/ushers`).then((r) => r.accesses),
);
const summary = computed(() => data.value?.summary);

// Live: every check-in by any usher appears at once. Rows that just arrived glow for a moment.
const fresh = ref(new Set<string>());
const live = useLiveCheckins(() => ({ as: 'couple', weddingId: wedding.value.id }), {
  sync: () => void refresh(),
  event: (event) => {
    if (!data.value) return;
    data.value = { checkins: applyCheckinEvent(data.value.checkins, event), summary: event.summary };
    if (event.type === 'created' || event.type === 'updated') {
      const id = event.checkin.guestId;
      fresh.value = new Set([...fresh.value, id]);
      setTimeout(() => (fresh.value = new Set([...fresh.value].filter((x) => x !== id))), 4000);
    }
  },
  ended: (reason) => (actionError.value = reason),
});
// Fallback while the live connection is down (bad venue signal): refresh every 30 seconds.
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  void live.connect();
  timer = setInterval(() => !live.connected.value && void refresh(), 30_000);
});
onBeforeUnmount(() => clearInterval(timer));

const actionError = ref('');

// ------------------------------------------------------------ desk settings & welcome screen

const { data: settingsData, refresh: refreshSettings } = await useAsyncData(`checkin-settings:${wedding.value.id}`, () =>
  api<CheckinSettingsResponse>(`${base.value}/checkin-settings`).then((r) => r.settings),
);
const desk = reactive({ souvenirEnabled: false, souvenirAuto: true, souvenirStock: '', angpaoEnabled: false, welcomeText: '' });
watch(
  settingsData,
  (s) => {
    if (!s) return;
    Object.assign(desk, { ...s, souvenirStock: s.souvenirStock == null ? '' : String(s.souvenirStock), welcomeText: s.welcomeText ?? '' });
  },
  { immediate: true },
);
const savingDesk = ref(false);
const deskSaved = ref(false);
async function saveDesk() {
  savingDesk.value = true;
  actionError.value = '';
  try {
    settingsData.value = (
      await api<CheckinSettingsResponse>(`${base.value}/checkin-settings`, {
        method: 'PUT',
        body: { ...desk, souvenirStock: desk.souvenirStock === '' ? null : Number(desk.souvenirStock), welcomeText: desk.welcomeText || null },
      })
    ).settings;
    deskSaved.value = true;
    setTimeout(() => (deskSaved.value = false), 2000);
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  } finally {
    savingDesk.value = false;
  }
}

const screenLink = ref('');
async function makeScreenLink() {
  if (settingsData.value?.screenActive && !confirm('Buat link baru? Layar yang memakai link lama langsung berhenti.')) return;
  actionError.value = '';
  try {
    const { token } = await api<ScreenLinkResponse>(`${base.value}/screen-link`, { method: 'POST' });
    screenLink.value = `${config.public.siteUrl}/layar/${token}`;
    await refreshSettings();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  }
}
async function removeScreenLink() {
  if (!confirm('Hapus link Layar Sapa? Layar yang sedang tampil langsung berhenti.')) return;
  try {
    await api(`${base.value}/screen-link`, { method: 'DELETE' });
    screenLink.value = '';
    await refreshSettings();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  }
}
const souvenirLeft = computed(() =>
  summary.value?.souvenirStock != null ? summary.value.souvenirStock - summary.value.souvenirGiven : null,
);

// ------------------------------------------------------------ usher links

const usherForm = reactive({ label: 'Meja penerima tamu', validUntil: '' });
const creating = ref(false);
const created = ref<{ link: string; pin: string; label: string } | null>(null);
const copied = ref('');

async function createUsher() {
  creating.value = true;
  actionError.value = '';
  try {
    const res = await api<CreateUsherAccessResponse>(`${base.value}/ushers`, {
      method: 'POST',
      body: { label: usherForm.label, ...(usherForm.validUntil ? { validUntil: usherForm.validUntil } : {}) },
    });
    created.value = { link: `${config.public.siteUrl}/penerima/${res.token}`, pin: res.pin, label: res.access.label };
    await refreshUshers();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  } finally {
    creating.value = false;
  }
}

async function copy(text: string, what: string) {
  await navigator.clipboard?.writeText(text).catch(() => undefined);
  copied.value = what;
  setTimeout(() => (copied.value = ''), 2000);
}

const shareText = computed(() =>
  created.value
    ? `Link penerima tamu (${created.value.label}) untuk pernikahan ${wedding.value.couple.groom.nickname} & ${wedding.value.couple.bride.nickname}:\n${created.value.link}\nPIN: ${created.value.pin}`
    : '',
);

async function revoke(id: string, label: string) {
  if (!confirm(`Cabut akses "${label}"? HP yang memakai link ini langsung keluar.`)) return;
  actionError.value = '';
  try {
    await api(`${base.value}/ushers/${id}`, { method: 'DELETE' });
    await refreshUshers();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  }
}

// ------------------------------------------------------------ manual check-in

const pickerOpen = ref(false);
const pickerQuery = ref('');
const guestList = ref<GuestDto[]>([]);
async function openPicker() {
  pickerOpen.value = true;
  guestList.value = (await api<GuestListResponse>(`${base.value}/guests`)).guests;
}
const pickable = computed(() => {
  const q = pickerQuery.value.trim().toLowerCase();
  return guestList.value
    .filter((g) => !g.checkedInAt && (!q || g.name.toLowerCase().includes(q) || g.groupName?.toLowerCase().includes(q)))
    .slice(0, 30);
});
async function checkInGuest(g: GuestDto) {
  actionError.value = '';
  try {
    await api<CheckinResultResponse>(`${base.value}/checkins`, { method: 'POST', body: { guestId: g.id } });
    g.checkedInAt = new Date().toISOString();
    await refresh();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  }
}

// ------------------------------------------------------------ list

const query = ref('');
const shown = computed(() => {
  const q = query.value.trim().toLowerCase();
  return (data.value?.checkins ?? []).filter((c) => !q || c.guestName.toLowerCase().includes(q) || c.groupName?.toLowerCase().includes(q));
});

async function patch(c: CheckinDto, body: Record<string, unknown>) {
  actionError.value = '';
  try {
    await api(`${base.value}/checkins/${c.guestId}`, { method: 'PATCH', body });
    await refresh();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  }
}
const setPax = (c: CheckinDto, pax: number) => pax >= 1 && pax <= 50 && patch(c, { pax });
const setItems = (c: CheckinDto, field: 'souvenirQty' | 'angpaoQty', value: number) => value >= 0 && value <= 50 && patch(c, { [field]: value });
function editNote(c: CheckinDto) {
  const note = prompt(`Kado / catatan untuk ${c.guestName}`, c.giftNote ?? '');
  if (note !== null) void patch(c, { giftNote: note.trim() || null });
}

/** The attendance list as CSV (opens in Excel / Google Sheets). */
function exportCsv() {
  const rows = [
    ['Jam', 'Nama', 'Grup', 'RSVP', 'Datang', 'Souvenir', 'Amplop', 'Kado / catatan', 'Cara', 'Dicatat oleh'],
    ...(data.value?.checkins ?? []).map((c) => [
      checkinDateTime(c.checkedInAt),
      c.guestName,
      c.groupName ?? '',
      rsvpText(c),
      String(c.pax),
      String(c.souvenirQty),
      String(c.angpaoQty),
      c.giftNote ?? '',
      CHECKIN_METHOD_LABELS[c.method],
      c.by ?? '',
    ]),
  ];
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
  a.download = `kehadiran-${wedding.value.slug}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function undo(c: CheckinDto) {
  if (!confirm(`Batalkan check-in ${c.guestName}?`)) return;
  actionError.value = '';
  try {
    await api(`${base.value}/checkins/${c.guestId}`, { method: 'DELETE' });
    await refresh();
  } catch (err) {
    actionError.value = apiErrorMessage(err);
  }
}

const rsvpText = (c: CheckinDto) => (c.rsvp ? `${RSVP_LABELS[c.rsvp.status]}${c.rsvp.status === 'attending' ? ` (${c.rsvp.pax})` : ''}` : '—');
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-1">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold text-brand-900">Kehadiran</h2>
        <span
          class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs"
          :class="live.connected.value ? 'bg-green-100 text-green-800' : 'bg-brand-100 text-brand-500'"
          :title="live.connected.value ? 'Update langsung aktif' : 'Menyambung ulang… data dimuat ulang tiap 30 detik'"
        >
          <span class="size-2 rounded-full" :class="live.connected.value ? 'animate-pulse bg-green-600' : 'bg-brand-300'" />
          {{ live.connected.value ? 'Live' : 'Offline' }}
        </span>
      </div>
      <p class="text-sm text-brand-700">
        Setiap tamu dengan link pribadi punya <strong>QR hadir</strong> di undangannya. Di hari acara, penerima tamu memindainya
        lewat link penerima tamu di bawah.
      </p>
    </div>

    <UiAlert v-if="!checkinAllowed" tone="info">
      Buku tamu digital (penerima tamu, QR check-in, layar sambutan) tersedia di paket
      <strong>Eksklusif</strong>.
      <NuxtLink :to="`/dashboard/weddings/${wedding.id}/paket`" class="font-semibold underline">Lihat paket</NuxtLink>
    </UiAlert>
    <UiAlert v-if="actionError" tone="error">{{ actionError }}</UiAlert>

    <!-- summary -->
    <div v-if="summary" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-xl border border-brand-100 bg-white p-4">
        <p class="text-2xl font-bold text-brand-900">{{ summary.checkedIn }}</p>
        <p class="text-xs text-brand-500">tamu hadir dari {{ summary.guests }}</p>
      </div>
      <div class="rounded-xl border border-brand-100 bg-white p-4">
        <p class="text-2xl font-bold text-brand-900">{{ summary.checkedInPax }}</p>
        <p class="text-xs text-brand-500">orang hadir</p>
      </div>
      <div class="rounded-xl border border-brand-100 bg-white p-4">
        <p class="text-2xl font-bold text-brand-900">{{ summary.rsvpAttendingPax }}</p>
        <p class="text-xs text-brand-500">orang konfirmasi hadir ({{ summary.rsvpAttending }} tamu)</p>
      </div>
      <div class="rounded-xl border border-brand-100 bg-white p-4">
        <p class="text-2xl font-bold text-brand-900">{{ summary.walkIns }}</p>
        <p class="text-xs text-brand-500">tamu baru di lokasi</p>
      </div>
      <div v-if="settingsData?.souvenirEnabled" class="rounded-xl border border-brand-100 bg-white p-4">
        <p class="text-2xl font-bold text-brand-900">{{ summary.souvenirGiven }}</p>
        <p class="text-xs text-brand-500">souvenir keluar{{ souvenirLeft !== null ? ` · sisa ${souvenirLeft}` : '' }}</p>
      </div>
      <div v-if="settingsData?.angpaoEnabled" class="rounded-xl border border-brand-100 bg-white p-4">
        <p class="text-2xl font-bold text-brand-900">{{ summary.angpao }}</p>
        <p class="text-xs text-brand-500">amplop diterima · {{ summary.gifts }} kado/catatan</p>
      </div>
    </div>

    <!-- desk settings -->
    <section class="space-y-3 rounded-xl border border-brand-100 bg-white p-4">
      <h3 class="font-semibold text-brand-900">Meja tamu: souvenir &amp; amplop</h3>
      <form class="space-y-3" @submit.prevent="saveDesk">
        <label class="flex items-center gap-2 text-sm"><input v-model="desk.souvenirEnabled" type="checkbox" /> Catat souvenir yang diberikan</label>
        <div v-if="desk.souvenirEnabled" class="ml-6 flex flex-wrap items-end gap-4">
          <label class="flex items-center gap-2 text-sm"><input v-model="desk.souvenirAuto" type="checkbox" /> Otomatis 1 souvenir saat check-in</label>
          <div class="w-48"><UiTextField v-model="desk.souvenirStock" label="Jumlah souvenir disiapkan" placeholder="mis. 300" /></div>
        </div>
        <label class="flex items-center gap-2 text-sm"><input v-model="desk.angpaoEnabled" type="checkbox" /> Catat amplop (angpao) dan kado</label>
        <p class="text-xs text-brand-500">Penerima tamu mencatat jumlah amplop dan catatan kado per tamu; isi amplop tidak dicatat.</p>
        <UiButton type="submit" :loading="savingDesk">{{ deskSaved ? 'Tersimpan ✓' : 'Simpan pengaturan' }}</UiButton>
      </form>
    </section>

    <!-- welcome screen -->
    <section class="space-y-3 rounded-xl border border-brand-100 bg-white p-4">
      <h3 class="font-semibold text-brand-900">Layar Sapa</h3>
      <p class="text-sm text-brand-700">
        Buka link ini di TV atau laptop yang tersambung ke layar di venue. Setiap tamu yang check-in disapa dengan namanya, memakai
        warna dan huruf undangan. Klik dua kali di layar untuk layar penuh.
      </p>
      <div class="flex flex-wrap items-end gap-3">
        <div class="min-w-64 flex-1"><UiTextField v-model="desk.welcomeText" label="Teks sapaan" placeholder="Selamat datang" /></div>
        <UiButton variant="secondary" :loading="savingDesk" @click="saveDesk">Simpan teks</UiButton>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UiButton @click="makeScreenLink">{{ settingsData?.screenActive ? 'Buat link baru' : 'Buat link Layar Sapa' }}</UiButton>
        <UiButton v-if="settingsData?.screenActive" variant="ghost" @click="removeScreenLink">Hapus link</UiButton>
        <span v-if="settingsData?.screenActive && !screenLink" class="text-xs text-brand-500">Link aktif (hanya ditampilkan saat dibuat).</span>
      </div>
      <div v-if="screenLink" class="space-y-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm">
        <p class="font-semibold text-green-900">Simpan link ini sekarang; link tidak bisa dilihat lagi.</p>
        <p class="break-all">{{ screenLink }}</p>
        <div class="flex gap-2">
          <UiButton variant="secondary" @click="copy(screenLink, 'layar')">{{ copied === 'layar' ? 'Tersalin ✓' : 'Salin link' }}</UiButton>
          <a :href="screenLink" target="_blank" rel="noopener" class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100">Buka</a>
        </div>
      </div>
    </section>

    <!-- usher links -->
    <section class="space-y-3 rounded-xl border border-brand-100 bg-white p-4">
      <h3 class="font-semibold text-brand-900">Link penerima tamu</h3>
      <p class="text-sm text-brand-700">
        Bagikan link dan PIN kepada penerima tamu. Mereka cukup membukanya di HP (tanpa akun), lalu memindai QR tamu atau mencari
        nama. Link berlaku sampai sehari setelah acara terakhir, kecuali diatur lain.
      </p>
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="createUsher">
        <div class="min-w-48 flex-1"><UiTextField v-model="usherForm.label" label="Nama (mis. Meja 1)" /></div>
        <div class="w-44"><UiTextField v-model="usherForm.validUntil" type="date" label="Berlaku sampai (opsional)" /></div>
        <UiButton type="submit" :loading="creating" :disabled="!usherForm.label.trim()">Buat link</UiButton>
      </form>

      <div v-if="created" class="space-y-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm">
        <p class="font-semibold text-green-900">Link "{{ created.label }}" dibuat. Simpan sekarang, PIN tidak bisa dilihat lagi.</p>
        <p class="break-all"><span class="text-brand-500">Link:</span> {{ created.link }}</p>
        <p><span class="text-brand-500">PIN:</span> <span class="font-mono text-lg font-bold tracking-widest">{{ created.pin }}</span></p>
        <div class="flex flex-wrap gap-2">
          <UiButton variant="secondary" @click="copy(shareText, 'semua')">{{ copied === 'semua' ? 'Tersalin ✓' : 'Salin link + PIN' }}</UiButton>
          <a
            class="inline-flex items-center rounded-lg border border-brand-300 bg-white px-4 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-50"
            :href="`https://wa.me/?text=${encodeURIComponent(shareText)}`"
            target="_blank"
            rel="noopener"
          >
            Kirim lewat WhatsApp
          </a>
          <UiButton variant="ghost" @click="created = null">Tutup</UiButton>
        </div>
      </div>

      <ul v-if="ushers?.length" class="divide-y divide-brand-100 text-sm">
        <li v-for="u in ushers" :key="u.id" class="flex flex-wrap items-center gap-2 py-2">
          <span class="font-medium text-brand-900">{{ u.label }}</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs"
            :class="u.active ? 'bg-green-100 text-green-800' : 'bg-brand-100 text-brand-500'"
          >
            {{ u.active ? 'Aktif' : u.revokedAt ? 'Dicabut' : 'Kedaluwarsa' }}
          </span>
          <span class="text-xs text-brand-500">
            s.d. {{ checkinDateTime(u.expiresAt) }}{{ u.lastUsedAt ? ` · terakhir dipakai ${checkinDateTime(u.lastUsedAt)}` : ' · belum dipakai' }}
          </span>
          <UiButton v-if="u.active" variant="ghost" class="ml-auto" @click="revoke(u.id, u.label)">Cabut</UiButton>
        </li>
      </ul>
    </section>

    <!-- list -->
    <section class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <h3 class="font-semibold text-brand-900">Tamu yang sudah hadir</h3>
        <input
          v-model="query"
          type="search"
          class="ml-auto w-56 rounded-lg border border-brand-100 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
          placeholder="Cari nama"
          aria-label="Cari tamu yang hadir"
        />
        <UiButton variant="secondary" @click="openPicker">+ Catat hadir</UiButton>
        <UiButton variant="ghost" :disabled="!data?.checkins.length" @click="exportCsv">Unduh CSV</UiButton>
      </div>

      <div v-if="pickerOpen" class="space-y-2 rounded-xl border border-brand-100 bg-white p-3">
        <div class="flex gap-2">
          <input
            v-model="pickerQuery"
            type="search"
            class="flex-1 rounded-lg border border-brand-100 px-3 py-2 text-sm outline-none focus:border-brand-500"
            placeholder="Cari tamu yang belum hadir"
            aria-label="Cari tamu"
          />
          <UiButton variant="ghost" @click="pickerOpen = false">Tutup</UiButton>
        </div>
        <ul class="max-h-64 divide-y divide-brand-100 overflow-y-auto text-sm">
          <li v-for="g in pickable" :key="g.id" class="flex items-center gap-2 py-1.5">
            <span class="flex-1">{{ g.name }} <span class="text-xs text-brand-500">{{ g.groupName }}</span></span>
            <UiButton variant="secondary" @click="checkInGuest(g)">Hadir</UiButton>
          </li>
          <li v-if="!pickable.length" class="py-2 text-center text-brand-500">Tidak ada tamu yang cocok.</li>
        </ul>
      </div>

      <div class="overflow-x-auto rounded-xl border border-brand-100 bg-white">
        <table class="w-full text-left text-sm">
          <thead class="bg-brand-50 text-xs text-brand-500">
            <tr>
              <th class="px-3 py-2">Jam</th>
              <th class="px-3 py-2">Tamu</th>
              <th class="px-3 py-2">RSVP</th>
              <th class="px-3 py-2">Datang</th>
              <th v-if="settingsData?.souvenirEnabled" class="px-3 py-2">Souvenir</th>
              <th v-if="settingsData?.angpaoEnabled" class="px-3 py-2">Amplop</th>
              <th v-if="settingsData?.angpaoEnabled" class="px-3 py-2">Kado / catatan</th>
              <th class="px-3 py-2">Cara</th>
              <th class="px-3 py-2" />
            </tr>
          </thead>
          <tbody class="divide-y divide-brand-100">
            <tr v-for="c in shown" :key="c.guestId" class="transition-colors duration-700" :class="fresh.has(c.guestId) ? 'bg-green-50' : ''">
              <td class="px-3 py-2 whitespace-nowrap text-brand-500">{{ checkinTime(c.checkedInAt) }}</td>
              <td class="px-3 py-2">
                <span class="font-medium text-brand-900">{{ c.guestName }}</span>
                <span v-if="c.groupName" class="block text-xs text-brand-500">{{ c.groupName }}</span>
              </td>
              <td class="px-3 py-2 whitespace-nowrap">{{ rsvpText(c) }}</td>
              <td class="px-3 py-2 whitespace-nowrap">
                <button type="button" class="px-1 text-brand-500" aria-label="Kurangi" @click="setPax(c, c.pax - 1)">−</button>
                <span class="font-semibold" :class="c.pax > c.maxPax ? 'text-amber-700' : ''">{{ c.pax }}</span>
                <button type="button" class="px-1 text-brand-500" aria-label="Tambah" @click="setPax(c, c.pax + 1)">+</button>
              </td>
              <td v-if="settingsData?.souvenirEnabled" class="px-3 py-2 whitespace-nowrap">
                <button type="button" class="px-1 text-brand-500" aria-label="Kurangi souvenir" @click="setItems(c, 'souvenirQty', c.souvenirQty - 1)">−</button>
                <span class="font-semibold">{{ c.souvenirQty }}</span>
                <button type="button" class="px-1 text-brand-500" aria-label="Tambah souvenir" @click="setItems(c, 'souvenirQty', c.souvenirQty + 1)">+</button>
              </td>
              <td v-if="settingsData?.angpaoEnabled" class="px-3 py-2 whitespace-nowrap">
                <button type="button" class="px-1 text-brand-500" aria-label="Kurangi amplop" @click="setItems(c, 'angpaoQty', c.angpaoQty - 1)">−</button>
                <span class="font-semibold">{{ c.angpaoQty }}</span>
                <button type="button" class="px-1 text-brand-500" aria-label="Tambah amplop" @click="setItems(c, 'angpaoQty', c.angpaoQty + 1)">+</button>
              </td>
              <td v-if="settingsData?.angpaoEnabled" class="max-w-48 px-3 py-2">
                <button type="button" class="text-left text-xs text-brand-700 hover:underline" @click="editNote(c)">{{ c.giftNote || '+ catatan' }}</button>
              </td>
              <td class="px-3 py-2 text-xs whitespace-nowrap text-brand-500">{{ CHECKIN_METHOD_LABELS[c.method] }}{{ c.by ? ` · ${c.by}` : '' }}</td>
              <td class="px-3 py-2 text-right"><UiButton variant="ghost" @click="undo(c)">Batalkan</UiButton></td>
            </tr>
            <tr v-if="!shown.length">
              <td colspan="9" class="px-3 py-6 text-center text-brand-500">Belum ada tamu yang tercatat hadir.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
