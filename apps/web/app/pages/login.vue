<script setup lang="ts">
import { loginSchema } from '@wedding/types';

definePageMeta({ layout: 'auth', middleware: 'guest' });
useHead({ title: 'Masuk' });

const route = useRoute();
const { login } = useAuth();

const form = reactive({ email: '', password: '' });
const errors = ref<FieldErrors>({});
const formError = ref('');
const pending = ref(false);
const justReset = computed(() => route.query.reset === '1');

async function submit() {
  formError.value = '';
  const check = validateForm(loginSchema, form);
  if (!check.ok) {
    errors.value = check.errors;
    return;
  }
  errors.value = {};
  pending.value = true;
  try {
    await login(check.data);
    await navigateTo(safeRedirect(route.query.redirect));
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
      <h1 class="font-serif text-2xl text-brand-900">Masuk</h1>
      <p class="text-sm text-brand-700">Lanjutkan mengelola undanganmu.</p>
    </div>

    <UiAlert v-if="justReset && !formError" tone="success">
      Password berhasil diganti. Silakan masuk dengan password baru.
    </UiAlert>
    <UiAlert v-if="formError" tone="error">{{ formError }}</UiAlert>

    <form class="space-y-4" novalidate @submit.prevent="submit">
      <UiTextField v-model="form.email" label="Email" type="email" autocomplete="email" :error="errors.email" />
      <UiTextField
        v-model="form.password"
        label="Password"
        type="password"
        autocomplete="current-password"
        :error="errors.password"
      />
      <div class="text-right">
        <NuxtLink to="/forgot-password" class="text-sm text-brand-500 hover:text-brand-900">Lupa password?</NuxtLink>
      </div>
      <UiButton type="submit" block :loading="pending">Masuk</UiButton>
    </form>

    <p class="text-center text-sm text-brand-700">
      Belum punya akun?
      <NuxtLink to="/register" class="font-semibold text-brand-900 underline">Daftar</NuxtLink>
    </p>
  </div>
</template>
