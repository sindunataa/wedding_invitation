<script setup lang="ts">
import { changePasswordSchema, updateProfileSchema } from '@wedding/types';

definePageMeta({ layout: 'dashboard', middleware: 'auth' });
useHead({ title: 'Profil' });

const { user, updateProfile, changePassword } = useAuth();

// ---- Profile ----
const profile = reactive({ name: user.value?.name ?? '' });
const profileErrors = ref<FieldErrors>({});
const profileMessage = ref<{ tone: 'success' | 'error'; text: string } | null>(null);
const profilePending = ref(false);

async function saveProfile() {
  profileMessage.value = null;
  const check = validateForm(updateProfileSchema, profile);
  if (!check.ok) {
    profileErrors.value = check.errors;
    return;
  }
  profileErrors.value = {};
  profilePending.value = true;
  try {
    await updateProfile(check.data);
    profile.name = check.data.name;
    profileMessage.value = { tone: 'success', text: 'Profil tersimpan.' };
  } catch (err) {
    profileErrors.value = apiFieldErrors(err);
    profileMessage.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    profilePending.value = false;
  }
}

// ---- Password ----
const password = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' });
const passwordErrors = ref<FieldErrors>({});
const passwordMessage = ref<{ tone: 'success' | 'error'; text: string } | null>(null);
const passwordPending = ref(false);

async function savePassword() {
  passwordMessage.value = null;
  const check = validateForm(changePasswordSchema, password);
  const nextErrors: FieldErrors = check.ok ? {} : { ...check.errors };
  if (password.newPassword && password.confirmPassword !== password.newPassword) {
    nextErrors.confirmPassword = 'Konfirmasi password tidak sama';
  }
  passwordErrors.value = nextErrors;
  if (!check.ok || Object.keys(nextErrors).length > 0) {
    return;
  }
  passwordPending.value = true;
  try {
    await changePassword(check.data);
    Object.assign(password, { currentPassword: '', newPassword: '', confirmPassword: '' });
    passwordMessage.value = {
      tone: 'success',
      text: 'Password diganti. Perangkat lain yang memakai akun ini sudah dikeluarkan.',
    };
  } catch (err) {
    passwordErrors.value = apiFieldErrors(err);
    passwordMessage.value = { tone: 'error', text: apiErrorMessage(err) };
  } finally {
    passwordPending.value = false;
  }
}
</script>

<template>
  <div class="max-w-xl space-y-8">
    <h1 class="font-serif text-3xl text-brand-900">Profil</h1>

    <section class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6">
      <h2 class="text-lg font-semibold text-brand-900">Data akun</h2>
      <UiAlert v-if="profileMessage" :tone="profileMessage.tone">{{ profileMessage.text }}</UiAlert>
      <form class="space-y-4" novalidate @submit.prevent="saveProfile">
        <UiTextField v-model="profile.name" label="Nama" autocomplete="name" :error="profileErrors.name" />
        <UiTextField
          :model-value="user?.email ?? ''"
          label="Email"
          type="email"
          readonly
          hint="Email belum bisa diganti."
        />
        <UiButton type="submit" :loading="profilePending">Simpan profil</UiButton>
      </form>
    </section>

    <section class="space-y-4 rounded-2xl border border-brand-100 bg-white p-6">
      <h2 class="text-lg font-semibold text-brand-900">Ganti password</h2>
      <UiAlert v-if="passwordMessage" :tone="passwordMessage.tone">{{ passwordMessage.text }}</UiAlert>
      <form class="space-y-4" novalidate @submit.prevent="savePassword">
        <UiTextField
          v-model="password.currentPassword"
          label="Password saat ini"
          type="password"
          autocomplete="current-password"
          :error="passwordErrors.currentPassword"
        />
        <UiTextField
          v-model="password.newPassword"
          label="Password baru"
          type="password"
          autocomplete="new-password"
          hint="Minimal 8 karakter."
          :error="passwordErrors.newPassword"
        />
        <UiTextField
          v-model="password.confirmPassword"
          label="Ulangi password baru"
          type="password"
          autocomplete="new-password"
          :error="passwordErrors.confirmPassword"
        />
        <UiButton type="submit" :loading="passwordPending">Ganti password</UiButton>
      </form>
    </section>
  </div>
</template>
