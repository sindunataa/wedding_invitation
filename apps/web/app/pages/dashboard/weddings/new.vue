<script setup lang="ts">
import { createWeddingSchema, slugify, type WeddingResponse } from '@wedding/types';

definePageMeta({ layout: 'dashboard', middleware: 'auth' });
useHead({ title: 'Buat undangan' });

const api = useApi();

const form = reactive({ groomNickname: '', brideNickname: '', slug: '' });
const errors = ref<FieldErrors>({});
const formError = ref('');
const pending = ref(false);

// Suggest the address from the nicknames until the user edits it themselves.
const slugTouched = ref(false);
watch(
  () => [form.groomNickname, form.brideNickname] as const,
  ([groom, bride]) => {
    if (!slugTouched.value) {
      form.slug = slugify(`${groom} ${bride}`);
    }
  },
);

function onSlugInput(value: string) {
  form.slug = value;
  slugTouched.value = value !== '';
}

async function submit() {
  formError.value = '';
  const check = validateForm(createWeddingSchema, form);
  if (!check.ok) {
    errors.value = check.errors;
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    const { wedding } = await api<WeddingResponse>('/weddings', { method: 'POST', body: check.data });
    // Next step: pick a look.
    await navigateTo(`/dashboard/weddings/${wedding.id}/templates`);
  } catch (err) {
    errors.value = apiFieldErrors(err);
    formError.value = apiErrorMessage(err);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="max-w-xl space-y-6">
    <NuxtLink to="/dashboard" class="text-sm text-brand-500 hover:text-brand-900">← Undangan saya</NuxtLink>
    <div class="space-y-1">
      <h1 class="font-serif text-3xl text-brand-900">Buat undangan</h1>
      <p class="text-brand-700">Mulai dari yang paling sederhana. Detail lainnya bisa dilengkapi nanti.</p>
    </div>

    <UiAlert v-if="formError" tone="error">{{ formError }}</UiAlert>

    <form class="space-y-5 rounded-2xl border border-brand-100 bg-white p-6" novalidate @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-2">
        <UiTextField
          v-model="form.groomNickname"
          label="Panggilan mempelai pria"
          placeholder="Rizky"
          :error="errors.groomNickname"
        />
        <UiTextField
          v-model="form.brideNickname"
          label="Panggilan mempelai wanita"
          placeholder="Aisyah"
          :error="errors.brideNickname"
        />
      </div>
      <WeddingSlugField :model-value="form.slug" :error="errors.slug" @update:model-value="onSlugInput" />
      <UiButton type="submit" :loading="pending">Buat undangan</UiButton>
    </form>
  </div>
</template>
