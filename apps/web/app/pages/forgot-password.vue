<script setup lang="ts">
import { forgotPasswordSchema } from '@wedding/types';

definePageMeta({ layout: 'auth', middleware: 'guest' });
useHead({ title: 'Lupa password' });

const api = useApi();

const form = reactive({ email: '' });
const errors = ref<FieldErrors>({});
const formError = ref('');
const sentMessage = ref('');
const pending = ref(false);

async function submit() {
  formError.value = '';
  const check = validateForm(forgotPasswordSchema, form);
  if (!check.ok) {
    errors.value = check.errors;
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    const res = await api<{ message: string }>('/auth/forgot-password', { method: 'POST', body: check.data });
    sentMessage.value = res.message;
  } catch (err) {
    errors.value = apiFieldErrors(err);
    formError.value = apiErrorMessage(err);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-1">
      <h1 class="font-serif text-2xl text-brand-900">Lupa password</h1>
      <p class="text-sm text-brand-700">Masukkan email akunmu. Kami kirim link untuk membuat password baru.</p>
    </div>

    <UiAlert v-if="sentMessage" tone="success">
      {{ sentMessage }} Link berlaku 1 jam. Periksa juga folder spam.
    </UiAlert>

    <template v-else>
      <UiAlert v-if="formError" tone="error">{{ formError }}</UiAlert>
      <form class="space-y-4" novalidate @submit.prevent="submit">
        <UiTextField v-model="form.email" label="Email" type="email" autocomplete="email" :error="errors.email" />
        <UiButton type="submit" block :loading="pending">Kirim link reset</UiButton>
      </form>
    </template>

    <p class="text-center text-sm text-brand-700">
      <NuxtLink to="/login" class="font-semibold text-brand-900 underline">Kembali ke halaman masuk</NuxtLink>
    </p>
  </div>
</template>
