<script setup lang="ts">
import {
  planAllows,
  type BulkGuestsResponse,
  type GuestDto,
  guestInputSchema,
  type GuestListResponse,
  type GuestResponse,
  parseGuestRows,
  RSVP_LABELS,
  waNumber,
} from '@wedding/types';

const wedding = useWedding();
/** WhatsApp sending and CSV export come with Premium. */
const guestTools = computed(() => planAllows(wedding.value.plan, 'guestTools'));
const paketLink = computed(() => `/dashboard/weddings/${wedding.value.id}/paket`);
const api = useApi();
const config = useRuntimeConfig();
const base = computed(() => `/weddings/${wedding.value.id}/guests`);

const { data, error, refresh } = await useAsyncData(`guests:${wedding.value.id}`, () => api<GuestListResponse>(base.value));
const guests = computed(() => data.value?.guests ?? []);
const stats = computed(() => data.value?.stats);

const linkOf = (g: GuestDto) => `${config.public.siteUrl}/${wedding.value.slug}?g=${g.token}`;

// ------------------------------------------------------------ add one
const form = reactive({ name: '', phone: '', groupName: '', maxPax: '2' });
const formErrors = ref<FieldErrors>({});
const adding = ref(false);
async function addGuest() {
  const check = validateForm(guestInputSchema, form);
  if (!check.ok) {
    formErrors.value = check.errors;
    return;
  }
  formErrors.value = {};
  adding.value = true;
  try {
    await api<GuestResponse>(base.value, { method: 'POST', body: check.data });
    Object.assign(form, { name: '', phone: '' });
    await refresh();
  } catch (err) {
    formErrors.value = { ...apiFieldErrors(err), name: apiFieldErrors(err).name ?? apiErrorMessage(err) };
  } finally {
    adding.value = false;
  }
}

// ------------------------------------------------------------ import
const importOpen = ref(false);
const importText = ref('');
const importRows = computed(() => parseGuestRows(importText.value));
const importInvalid = computed(() => importRows.value.filter((r) => !guestInputSchema.safeParse(r).success).length);
const importing = ref(false);
const importMessage = ref<{ tone: 'success' | 'error'; text: string } | null>(null);
async function importGuests() {
  importMessage.value = null;
  importing.value = true;
  try {
    const valid = importRows.value.filter((r) => guestInputSchema.safeParse(r).success);
    const res = await api<BulkGuestsResponse>(`${base.value}/bulk`, { method: 'POST', body: { guests: valid } });
    importMessage.value = { tone: 'success', text: `${res.created} tamu ditambahkan.` };
    importText.value = '';
    await refresh();
  } catch (err) {
    importMessage.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    importing.value = false;
  }
}

// ------------------------------------------------------------ WhatsApp message
const defaultTemplate = `Kepada Yth.\n{nama}\n\nTanpa mengurangi rasa hormat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir di acara pernikahan kami.\n\nInfo lengkap & konfirmasi kehadiran:\n{link}\n\nTerima kasih.\n${wedding.value.title}`;
const templateKey = `wa-template:${wedding.value.id}`;
const template = ref(defaultTemplate);
onMounted(() => {
  try {
    template.value = localStorage.getItem(templateKey) ?? defaultTemplate;
  } catch {
    /* private mode */
  }
});
watch(template, (v) => {
  try {
    localStorage.setItem(templateKey, v);
  } catch {
    /* private mode */
  }
});
const messageFor = (g: GuestDto) => template.value.replaceAll('{nama}', g.name).replaceAll('{link}', linkOf(g));
const waLink = (g: GuestDto) =>
  `https://wa.me/${g.phone ? waNumber(g.phone) : ''}?text=${encodeURIComponent(messageFor(g))}`;

const copied = ref<string | null>(null);
async function copy(text: string, key: string) {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = key;
    setTimeout(() => (copied.value === key ? (copied.value = null) : null), 2000);
  } catch {
    copied.value = null;
  }
}

// ------------------------------------------------------------ filter
const search = ref('');
const filter = ref<'all' | 'unopened' | 'opened' | 'attending' | 'not_attending' | 'maybe' | 'pending'>('all');
const group = ref('');
const groups = computed(() => [...new Set(guests.value.map((g) => g.groupName).filter(Boolean))].sort() as string[]);
const shown = computed(() => {
  const q = search.value.trim().toLowerCase();
  return guests.value.filter((g) => {
    if (q && !`${g.name} ${g.phone ?? ''} ${g.groupName ?? ''}`.toLowerCase().includes(q)) return false;
    if (group.value && g.groupName !== group.value) return false;
    switch (filter.value) {
      case 'unopened':
        return !g.openedAt;
      case 'opened':
        return !!g.openedAt;
      case 'pending':
        return !g.rsvp;
      case 'all':
        return true;
      default:
        return g.rsvp?.status === filter.value;
    }
  });
});
const FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'unopened', label: 'Belum dibuka' },
  { id: 'opened', label: 'Sudah dibuka' },
  { id: 'attending', label: 'Hadir' },
  { id: 'not_attending', label: 'Tidak hadir' },
  { id: 'maybe', label: 'Ragu' },
  { id: 'pending', label: 'Belum jawab' },
] as const;

// ------------------------------------------------------------ edit / delete
const editId = ref<string | null>(null);
const edit = reactive({ name: '', phone: '', groupName: '', maxPax: '2' });
const editErrors = ref<FieldErrors>({});
function startEdit(g: GuestDto) {
  editId.value = g.id;
  editErrors.value = {};
  Object.assign(edit, { name: g.name, phone: g.phone ?? '', groupName: g.groupName ?? '', maxPax: String(g.maxPax) });
}
async function saveEdit(g: GuestDto) {
  const check = validateForm(guestInputSchema, edit);
  if (!check.ok) {
    editErrors.value = check.errors;
    return;
  }
  try {
    await api<GuestResponse>(`${base.value}/${g.id}`, { method: 'PATCH', body: check.data });
    editId.value = null;
    await refresh();
  } catch (err) {
    editErrors.value = { ...apiFieldErrors(err), name: apiErrorMessage(err) };
  }
}
const confirmDelete = ref<string | null>(null);
async function remove(g: GuestDto) {
  await api(`${base.value}/${g.id}`, { method: 'DELETE' });
  confirmDelete.value = null;
  await refresh();
}

// ------------------------------------------------------------ export
function exportCsv() {
  const cell = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const header = ['Nama', 'HP', 'Grup', 'Jatah', 'Link', 'Dibuka', 'Kehadiran', 'Jumlah hadir', 'Catatan'];
  const rows = guests.value.map((g) => [
    g.name,
    g.phone,
    g.groupName,
    g.maxPax,
    linkOf(g),
    g.openedAt ? new Date(g.openedAt).toLocaleString('id-ID') : '',
    g.rsvp ? RSVP_LABELS[g.rsvp.status] : 'Belum jawab',
    g.rsvp?.status === 'attending' ? g.rsvp.pax : '',
    g.rsvp?.note,
  ]);
  const csv = '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `tamu-${wedding.value.slug}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const badge = (g: GuestDto) =>
  !g.rsvp
    ? 'bg-brand-50 text-brand-500'
    : g.rsvp.status === 'attending'
      ? 'bg-emerald-50 text-emerald-700'
      : g.rsvp.status === 'not_attending'
        ? 'bg-rose-50 text-rose-700'
        : 'bg-amber-50 text-amber-700';
const input = 'w-full rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm';
</script>

<template>
  <div class="space-y-6">
    <UiAlert v-if="error" tone="error">{{ apiErrorMessage(error) }}</UiAlert>

    <!-- Stats -->
    <dl v-if="stats" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-2xl border border-brand-100 bg-white p-4">
        <dt class="text-xs text-brand-500">Diundang</dt>
        <dd class="text-2xl font-semibold text-brand-900">{{ stats.guests }}</dd>
        <dd class="text-xs text-brand-500">{{ stats.invitedPax }} kursi</dd>
      </div>
      <div class="rounded-2xl border border-brand-100 bg-white p-4">
        <dt class="text-xs text-brand-500">Sudah dibuka</dt>
        <dd class="text-2xl font-semibold text-brand-900">{{ stats.opened }}</dd>
        <dd class="text-xs text-brand-500">{{ stats.guests - stats.opened }} belum</dd>
      </div>
      <div class="rounded-2xl border border-emerald-100 bg-white p-4">
        <dt class="text-xs text-emerald-700">Hadir</dt>
        <dd class="text-2xl font-semibold text-emerald-700">{{ stats.attending }}</dd>
        <dd class="text-xs text-emerald-700">{{ stats.attendingPax }} orang</dd>
      </div>
      <div class="rounded-2xl border border-brand-100 bg-white p-4">
        <dt class="text-xs text-brand-500">Tidak / ragu / belum</dt>
        <dd class="text-2xl font-semibold text-brand-900">{{ stats.notAttending }} / {{ stats.maybe }} / {{ stats.pending }}</dd>
      </div>
    </dl>

    <!-- Add + import -->
    <section class="space-y-3 rounded-2xl border border-brand-100 bg-white p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-brand-900">Tambah tamu</h2>
        <div class="flex gap-2">
          <UiButton variant="ghost" @click="importOpen = !importOpen">{{ importOpen ? 'Tutup impor' : 'Impor dari Excel' }}</UiButton>
          <UiButton v-if="guestTools" variant="secondary" :disabled="!guests.length" @click="exportCsv">Ekspor CSV</UiButton>
          <NuxtLink
            v-else
            :to="paketLink"
            class="rounded-lg border border-brand-200 px-4 py-2.5 text-sm font-semibold text-brand-500 hover:bg-brand-50"
            title="Ekspor CSV tersedia mulai paket Premium"
          >
            Ekspor CSV · Premium
          </NuxtLink>
        </div>
      </div>
      <form class="grid gap-2 sm:grid-cols-[2fr_1.5fr_1.2fr_0.7fr_auto] sm:items-start" novalidate @submit.prevent="addGuest">
        <div>
          <input v-model="form.name" :class="input" placeholder="Nama tamu" aria-label="Nama tamu" />
          <p v-if="formErrors.name" class="mt-1 text-xs text-rose-600">{{ formErrors.name }}</p>
        </div>
        <div>
          <input v-model="form.phone" :class="input" placeholder="No. WhatsApp (opsional)" aria-label="Nomor WhatsApp" inputmode="tel" />
          <p v-if="formErrors.phone" class="mt-1 text-xs text-rose-600">{{ formErrors.phone }}</p>
        </div>
        <input v-model="form.groupName" :class="input" placeholder="Grup (opsional)" aria-label="Grup" list="guest-groups" />
        <div>
          <input v-model="form.maxPax" :class="input" type="number" min="1" max="20" aria-label="Jatah orang" title="Jatah orang" />
          <p v-if="formErrors.maxPax" class="mt-1 text-xs text-rose-600">{{ formErrors.maxPax }}</p>
        </div>
        <UiButton type="submit" :loading="adding">Tambah</UiButton>
      </form>
      <datalist id="guest-groups"><option v-for="g in groups" :key="g" :value="g" /></datalist>

      <div v-if="importOpen" class="space-y-2 border-t border-brand-100 pt-3">
        <p class="text-sm text-brand-700">
          Tempel dari Excel/Google Sheets, satu tamu per baris: <strong>Nama, No. HP, Grup, Jatah</strong> (kolom selain nama
          boleh kosong; baris judul "Nama" dilewati).
        </p>
        <textarea v-model="importText" rows="6" :class="input" placeholder="Budi Santoso	0812xxxx	Kantor	2" aria-label="Daftar tamu" />
        <UiAlert v-if="importMessage" :tone="importMessage.tone">{{ importMessage.text }}</UiAlert>
        <div class="flex flex-wrap items-center gap-3">
          <UiButton :loading="importing" :disabled="!importRows.length || importRows.length === importInvalid" @click="importGuests">
            Impor {{ importRows.length - importInvalid }} tamu
          </UiButton>
          <span v-if="importInvalid" class="text-sm text-rose-600">{{ importInvalid }} baris tidak valid dilewati</span>
        </div>
      </div>
    </section>

    <!-- WhatsApp template -->
    <details class="rounded-2xl border border-brand-100 bg-white p-5">
      <summary class="cursor-pointer text-sm font-semibold text-brand-900">Template pesan WhatsApp</summary>
      <div class="mt-3 space-y-2">
        <textarea v-model="template" rows="8" :class="input" aria-label="Template pesan WhatsApp" />
        <p class="text-xs text-brand-500">{nama} dan {link} diganti otomatis untuk setiap tamu. Template disimpan di browser ini.</p>
        <UiButton variant="ghost" @click="template = defaultTemplate">Kembalikan bawaan</UiButton>
      </div>
    </details>

    <!-- List -->
    <section class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <input v-model="search" type="search" placeholder="Cari nama, HP, grup…" aria-label="Cari tamu" :class="[input, 'sm:max-w-xs']" />
        <select v-if="groups.length" v-model="group" :class="[input, 'w-auto']" aria-label="Grup">
          <option value="">Semua grup</option>
          <option v-for="g in groups" :key="g" :value="g">{{ g }}</option>
        </select>
        <div class="flex flex-wrap gap-1" role="group" aria-label="Saring status">
          <button
            v-for="f in FILTERS"
            :key="f.id"
            type="button"
            class="rounded-full border px-3 py-1 text-xs"
            :class="filter === f.id ? 'border-brand-700 bg-brand-700 text-white' : 'border-brand-100 bg-white text-brand-700'"
            :aria-pressed="filter === f.id"
            @click="filter = f.id"
          >
            {{ f.label }}
          </button>
        </div>
      </div>

      <p v-if="!guests.length" class="rounded-2xl border border-dashed border-brand-300 bg-white p-6 text-center text-sm text-brand-700">
        Belum ada tamu. Tambahkan satu per satu atau impor dari Excel. Setiap tamu mendapat link pribadi untuk RSVP.
      </p>
      <p v-else-if="!shown.length" class="text-sm text-brand-500">Tidak ada tamu yang cocok.</p>

      <ul class="divide-y divide-brand-100 overflow-hidden rounded-2xl border border-brand-100 bg-white">
        <li v-for="g in shown" :key="g.id" class="space-y-2 p-4">
          <template v-if="editId === g.id">
            <div class="grid gap-2 sm:grid-cols-4">
              <input v-model="edit.name" :class="input" aria-label="Nama" />
              <input v-model="edit.phone" :class="input" aria-label="No. HP" placeholder="No. HP" />
              <input v-model="edit.groupName" :class="input" aria-label="Grup" placeholder="Grup" list="guest-groups" />
              <input v-model="edit.maxPax" :class="input" type="number" min="1" max="20" aria-label="Jatah orang" />
            </div>
            <p v-for="(msg, k) in editErrors" :key="k" class="text-xs text-rose-600">{{ msg }}</p>
            <div class="flex gap-2">
              <UiButton @click="saveEdit(g)">Simpan</UiButton>
              <UiButton variant="ghost" @click="editId = null">Batal</UiButton>
            </div>
          </template>
          <template v-else>
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold text-brand-900">
                  {{ g.name }}
                  <span v-if="g.groupName" class="ml-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-normal text-brand-700">{{ g.groupName }}</span>
                </p>
                <p class="text-xs text-brand-500">
                  {{ g.phone || 'Tanpa nomor' }} · jatah {{ g.maxPax }} orang ·
                  {{ g.openedAt ? `dibuka ${g.openCount}×` : 'belum dibuka' }}
                </p>
              </div>
              <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="badge(g)">
                {{ g.rsvp ? RSVP_LABELS[g.rsvp.status] : 'Belum jawab' }}
                <template v-if="g.rsvp?.status === 'attending'"> · {{ g.rsvp.pax }} org</template>
              </span>
            </div>
            <p v-if="g.rsvp?.note" class="text-sm text-brand-700">“{{ g.rsvp.note }}”</p>
            <div class="flex flex-wrap gap-2">
              <UiButton variant="secondary" @click="copy(linkOf(g), `link-${g.id}`)">{{ copied === `link-${g.id}` ? 'Tersalin ✓' : 'Salin link' }}</UiButton>
              <a v-if="guestTools" :href="waLink(g)" target="_blank" rel="noopener" class="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                Kirim WhatsApp
              </a>
              <NuxtLink
                v-else
                :to="paketLink"
                class="rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                title="Kirim lewat WhatsApp tersedia mulai paket Premium"
              >
                Kirim WhatsApp · Premium
              </NuxtLink>
              <UiButton variant="ghost" @click="copy(messageFor(g), `msg-${g.id}`)">{{ copied === `msg-${g.id}` ? 'Pesan tersalin ✓' : 'Salin pesan' }}</UiButton>
              <UiButton variant="ghost" @click="startEdit(g)">Ubah</UiButton>
              <template v-if="confirmDelete === g.id">
                <button type="button" class="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white" @click="remove(g)">Ya, hapus</button>
                <UiButton variant="ghost" @click="confirmDelete = null">Batal</UiButton>
              </template>
              <UiButton v-else variant="ghost" @click="confirmDelete = g.id">Hapus</UiButton>
            </div>
          </template>
        </li>
      </ul>
    </section>
  </div>
</template>
