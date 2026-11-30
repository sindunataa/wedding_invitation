<script setup lang="ts">
import { updateWeddingSchema, type WeddingResponse, WEDDING_TIMEZONES } from '@wedding/types';

const wedding = useWedding();
const api = useApi();

const form = reactive({
  title: wedding.value.title,
  slug: wedding.value.slug,
  timezone: wedding.value.timezone as string,
});
const errors = ref<FieldErrors>({});
const message = ref<{ tone: 'success' | 'error'; text: string } | null>(null);
const pending = ref(false);

const timezoneOptions = Object.entries(WEDDING_TIMEZONES).map(([value, tz]) => ({
  value,
  label: `${tz.label} (UTC${tz.offset})`,
}));

async function save() {
  message.value = null;
  const check = validateForm(updateWeddingSchema, form);
  if (!check.ok) {
    errors.value = check.errors;
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    const res = await api<WeddingResponse>(`/weddings/${wedding.value.id}`, { method: 'PATCH', body: check.data });
    wedding.value = res.wedding;
    message.value = { tone: 'success', text: 'Pengaturan tersimpan.' };
  } catch (err) {
    errors.value = apiFieldErrors(err);
    message.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    pending.value = false;
  }
}

// ---- Delete ----
const confirmSlug = ref('');
const deleting = ref(false);
const deleteError = ref('');

async function remove() {
  deleteError.value = '';
  deleting.value = true;
  try {
    await api(`/weddings/${wedding.value.id}`, { method: 'DELETE' });
    await navigateTo('/dashboard');
  } catch (err) {
    deleteError.value = apiErrorMessage(err);
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div class="max-w-xl space-y-8">
    <form class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6" novalidate @submit.prevent="save">
      <h2 class="text-lg font-semibold text-brand-900">Informasi dasar</h2>
      <UiAlert v-if="message" :tone="message.tone">{{ message.text }}</UiAlert>
      <UiTextField
        v-model="form.title"
        label="Judul"
        hint="Dipakai di dashboard dan sebagai judul halaman undangan."
        :error="errors.title"
      />
      <WeddingSlugField v-model="form.slug" :except-id="wedding.id" :error="errors.slug" />
      <UiAlert v-if="wedding.status === 'published' && form.slug !== wedding.slug" tone="info">
        Undangan sudah dipublikasikan. Tautan lama akan berhenti bekerja setelah alamat diganti.
      </UiAlert>
      <UiSelectField
        v-model="form.timezone"
        label="Zona waktu acara"
        :options="timezoneOptions"
        :error="errors.timezone"
      />
      <UiButton type="submit" :loading="pending">Simpan pengaturan</UiButton>
    </form>

    <section class="space-y-4 rounded-2xl border border-rose-200 bg-white p-6">
      <h2 class="text-lg font-semibold text-rose-700">Hapus undangan</h2>
      <p class="text-sm text-brand-700">
        Semua data undangan ini (mempelai dan acara) dihapus permanen dan tautannya berhenti bekerja.
      </p>
      <UiAlert v-if="deleteError" tone="error">{{ deleteError }}</UiAlert>
      <UiTextField
        v-model="confirmSlug"
        :label="`Ketik ${wedding.slug} untuk konfirmasi`"
        autocomplete="off"
      />
      <button
        type="button"
        class="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="confirmSlug !== wedding.slug || deleting"
        @click="remove"
      >
        {{ deleting ? 'Menghapus…' : 'Hapus permanen' }}
      </button>
    </section>
  </div>
</template>
