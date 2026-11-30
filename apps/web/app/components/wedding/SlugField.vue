<script setup lang="ts">
import { type SlugAvailabilityResponse, slugSchema } from '@wedding/types';

const model = defineModel<string>({ default: '' });

const props = withDefaults(
  defineProps<{
    label?: string;
    error?: string;
    /** The wedding being edited, so its current address counts as available. */
    exceptId?: string;
  }>(),
  { label: 'Alamat undangan', error: undefined, exceptId: undefined },
);

const config = useRuntimeConfig();
const api = useApi();
const id = useId();

const host = computed(() => `${config.public.siteUrl.replace(/^https?:\/\//, '')}/`);
const state = ref<{ status: 'idle' | 'checking' | 'ok' | 'bad'; message?: string }>({ status: 'idle' });

let timer: ReturnType<typeof setTimeout> | undefined;
let lastRequest = 0;

function onInput(event: Event) {
  // Make typing forgiving: spaces become dashes, everything lower-case.
  model.value = (event.target as HTMLInputElement).value.toLowerCase().replace(/\s+/g, '-');
}

function check(value: string) {
  clearTimeout(timer);
  if (!value) {
    state.value = { status: 'idle' };
    return;
  }
  const parsed = slugSchema.safeParse(value);
  if (!parsed.success) {
    state.value = { status: 'bad', message: parsed.error.issues[0]?.message };
    return;
  }
  state.value = { status: 'checking', message: 'Memeriksa…' };
  const request = ++lastRequest;
  timer = setTimeout(async () => {
    try {
      const res = await api<SlugAvailabilityResponse>('/weddings/slug-availability', {
        query: { slug: parsed.data, exceptId: props.exceptId },
      });
      if (request !== lastRequest) return;
      state.value = res.available
        ? { status: 'ok', message: 'Alamat tersedia' }
        : { status: 'bad', message: res.reason };
    } catch {
      if (request === lastRequest) state.value = { status: 'idle' };
    }
  }, 400);
}

onMounted(() => {
  watch(model, check, { immediate: true });
});
onBeforeUnmount(() => clearTimeout(timer));

const message = computed(() => props.error ?? state.value.message);
const tone = computed(() =>
  props.error || state.value.status === 'bad'
    ? 'text-rose-600'
    : state.value.status === 'ok'
      ? 'text-emerald-700'
      : 'text-brand-500',
);
</script>

<template>
  <div class="space-y-1.5">
    <label :for="id" class="block text-sm font-medium text-brand-900">{{ label }}</label>
    <div
      class="flex overflow-hidden rounded-lg border bg-white focus-within:ring-4"
      :class="
        error || state.status === 'bad'
          ? 'border-rose-400 focus-within:ring-rose-100'
          : 'border-brand-100 focus-within:border-brand-500 focus-within:ring-brand-100'
      "
    >
      <span class="flex items-center border-r border-brand-100 bg-brand-50 px-3 text-sm text-brand-500 select-none">
        {{ host }}
      </span>
      <input
        :id="id"
        :value="model"
        type="text"
        inputmode="url"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="min-w-0 flex-1 px-3 py-2.5 text-base text-brand-900 outline-none"
        :aria-invalid="error || state.status === 'bad' ? 'true' : undefined"
        :aria-describedby="`${id}-message`"
        @input="onInput"
      />
    </div>
    <p :id="`${id}-message`" class="min-h-5 text-sm" :class="tone" aria-live="polite">{{ message }}</p>
  </div>
</template>
