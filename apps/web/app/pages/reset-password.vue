<script setup lang="ts">
import { resetPasswordSchema } from '@wedding/types';

definePageMeta({ layout: 'auth' });
useHead({ title: 'Buat password baru', meta: [{ name: 'referrer', content: 'no-referrer' }] });

const route = useRoute();
const api = useApi();

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const form = reactive({ password: '', confirmPassword: '' });
const errors = ref<FieldErrors>({});
const formError = ref('');
const pending = ref(false);

async function submit() {
  formError.value = '';
  const check = validateForm(resetPasswordSchema, { token: token.value, password: form.password });
  const nextErrors: FieldErrors = check.ok ? {} : { ...check.errors };
  if (form.password && form.confirmPassword !== form.password) {
    nextErrors.confirmPassword = 'Konfirmasi password tidak sama';
  }
  if (nextErrors.token) {
    formError.value = 'Link reset tidak valid. Minta link baru.';
  }
  errors.value = nextErrors;
  if (!check.ok || Object.keys(nextErrors).length > 0) {
    return;
  }
  pending.value = true;
  try {
    await api('/auth/reset-password', { method: 'POST', body: check.data });
    await navigateTo({ path: '/login', query: { reset: '1' } });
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
      <h1 class="font-serif text-2xl text-brand-900">Buat password baru</h1>
      <p class="text-sm text-brand-700">Setelah diganti, semua perangkat lain akan otomatis keluar.</p>
    </div>

    <UiAlert v-if="!token" tone="error">
      Link reset tidak lengkap.
      <NuxtLink to="/forgot-password" class="font-semibold underline">Minta link baru</NuxtLink>.
    </UiAlert>

    <template v-else>
      <UiAlert v-if="formError" tone="error">
        {{ formError }}
        <NuxtLink to="/forgot-password" class="font-semibold underline">Minta link baru</NuxtLink>
      </UiAlert>
      <form class="space-y-4" novalidate @submit.prevent="submit">
        <UiTextField
          v-model="form.password"
          label="Password baru"
          type="password"
          autocomplete="new-password"
          hint="Minimal 8 karakter."
          :error="errors.password"
        />
        <UiTextField
          v-model="form.confirmPassword"
          label="Ulangi password baru"
          type="password"
          autocomplete="new-password"
          :error="errors.confirmPassword"
        />
        <UiButton type="submit" block :loading="pending">Simpan password</UiButton>
      </form>
    </template>
  </div>
</template>
