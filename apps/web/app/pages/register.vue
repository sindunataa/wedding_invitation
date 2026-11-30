<script setup lang="ts">
import { registerSchema } from '@wedding/types';

definePageMeta({ layout: 'auth', middleware: 'guest' });
useHead({ title: 'Daftar' });

const { register } = useAuth();

const form = reactive({ name: '', email: '', password: '' });
const errors = ref<FieldErrors>({});
const formError = ref('');
const pending = ref(false);

async function submit() {
  formError.value = '';
  const check = validateForm(registerSchema, form);
  if (!check.ok) {
    errors.value = check.errors;
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    await register(check.data);
    await navigateTo('/dashboard');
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
      <h1 class="font-serif text-2xl text-brand-900">Buat akun</h1>
      <p class="text-sm text-brand-700">Gratis. Kamu bisa mulai mendesain setelah mendaftar.</p>
    </div>

    <UiAlert v-if="formError" tone="error">{{ formError }}</UiAlert>

    <form class="space-y-4" novalidate @submit.prevent="submit">
      <UiTextField v-model="form.name" label="Nama" autocomplete="name" :error="errors.name" />
      <UiTextField v-model="form.email" label="Email" type="email" autocomplete="email" :error="errors.email" />
      <UiTextField
        v-model="form.password"
        label="Password"
        type="password"
        autocomplete="new-password"
        hint="Minimal 8 karakter."
        :error="errors.password"
      />
      <UiButton type="submit" block :loading="pending">Daftar</UiButton>
    </form>

    <p class="text-center text-sm text-brand-700">
      Sudah punya akun?
      <NuxtLink to="/login" class="font-semibold text-brand-900 underline">Masuk</NuxtLink>
    </p>
  </div>
</template>
