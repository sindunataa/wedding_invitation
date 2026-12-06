<script setup lang="ts">
import { coupleSchema, type PartnerRole, type WeddingResponse } from '@wedding/types';

const wedding = useWedding();
const api = useApi();

type PersonForm = {
  fullName: string;
  nickname: string;
  fatherName: string;
  motherName: string;
  childOrder: string;
  instagram: string;
};

function toForm(role: PartnerRole): PersonForm {
  const p = wedding.value.couple[role];
  return {
    fullName: p.fullName ?? '',
    nickname: p.nickname,
    fatherName: p.fatherName ?? '',
    motherName: p.motherName ?? '',
    childOrder: p.childOrder ?? '',
    instagram: p.instagram ?? '',
  };
}

const form = reactive({ groom: toForm('groom'), bride: toForm('bride') });
const errors = ref<FieldErrors>({});
const message = ref<{ tone: 'success' | 'error' | 'info'; text: string; details?: string[] } | null>(null);
const pending = ref(false);

const sections: { role: PartnerRole; title: string; child: string }[] = [
  { role: 'groom', title: 'Mempelai pria', child: 'Putra pertama' },
  { role: 'bride', title: 'Mempelai wanita', child: 'Putri kedua' },
];

async function save() {
  message.value = null;
  const check = validateForm(coupleSchema, form);
  if (!check.ok) {
    errors.value = check.errors;
    message.value = { tone: 'error', text: 'Periksa lagi isian yang ditandai merah.' };
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    const res = await saveWithCorrection((useCorrection) =>
      api<WeddingResponse>(`/weddings/${wedding.value.id}/couple`, {
        method: 'PUT',
        body: check.data,
        query: useCorrection ? { useCorrection: 'true' } : undefined,
      }),
    );
    if (!res) {
      message.value = { tone: 'info', text: 'Belum disimpan. Nama mempelai tidak diubah.' };
      return;
    }
    wedding.value = res.wedding;
    Object.assign(form, { groom: toForm('groom'), bride: toForm('bride') });
    message.value = { tone: 'success', text: 'Data mempelai tersimpan.' };
  } catch (err) {
    errors.value = apiFieldErrors(err);
    message.value = { tone: 'error', text: apiErrorMessage(err), details: isIdentityLocked(err) ? apiErrorList(err) : [] };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form class="space-y-6" novalidate @submit.prevent="save">
    <WeddingIdentityLockNote />
    <UiAlert v-if="message" :tone="message.tone">
      {{ message.text }}
      <ul v-if="message.details?.length" class="mt-2 list-disc pl-5">
        <li v-for="d in message.details" :key="d">{{ d }}</li>
      </ul>
    </UiAlert>

    <div class="grid gap-6 lg:grid-cols-2">
      <fieldset
        v-for="section in sections"
        :key="section.role"
        class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6"
      >
        <legend class="sr-only">{{ section.title }}</legend>
        <h2 class="text-lg font-semibold text-brand-900" aria-hidden="true">{{ section.title }}</h2>
        <UiTextField
          v-model="form[section.role].fullName"
          label="Nama lengkap"
          hint="Ditampilkan di undangan. Wajib sebelum dipublikasikan."
          :error="errors[`${section.role}.fullName`]"
        />
        <UiTextField
          v-model="form[section.role].nickname"
          label="Nama panggilan"
          :error="errors[`${section.role}.nickname`]"
        />
        <UiTextField
          v-model="form[section.role].childOrder"
          label="Anak ke-"
          :placeholder="section.child"
          :error="errors[`${section.role}.childOrder`]"
        />
        <div class="grid gap-4 sm:grid-cols-2">
          <UiTextField
            v-model="form[section.role].fatherName"
            label="Nama ayah"
            placeholder="Bapak …"
            :error="errors[`${section.role}.fatherName`]"
          />
          <UiTextField
            v-model="form[section.role].motherName"
            label="Nama ibu"
            placeholder="Ibu …"
            :error="errors[`${section.role}.motherName`]"
          />
        </div>
        <UiTextField
          v-model="form[section.role].instagram"
          label="Instagram"
          placeholder="@username"
          :error="errors[`${section.role}.instagram`]"
        />
      </fieldset>
    </div>

    <UiButton type="submit" :loading="pending">Simpan data mempelai</UiButton>
  </form>
</template>
