<script setup lang="ts">
const model = defineModel<string>({ default: '' });

const props = withDefaults(
  defineProps<{
    label: string;
    type?: 'text' | 'email' | 'password' | 'date' | 'time' | 'url';
    placeholder?: string;
    autocomplete?: string;
    error?: string;
    hint?: string;
    disabled?: boolean;
    readonly?: boolean;
  }>(),
  {
    type: 'text',
    placeholder: undefined,
    autocomplete: 'off',
    error: undefined,
    hint: undefined,
    disabled: false,
    readonly: false,
  },
);

const id = useId();
const reveal = ref(false);
const inputType = computed(() => (props.type === 'password' && reveal.value ? 'text' : props.type));
const describedBy = computed(() =>
  props.error ? `${id}-error` : props.hint ? `${id}-hint` : undefined,
);
</script>

<template>
  <div class="space-y-1.5">
    <label :for="id" class="block text-sm font-medium text-brand-900">{{ label }}</label>
    <div class="relative">
      <input
        :id="id"
        v-model="model"
        :type="inputType"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :disabled="disabled"
        :readonly="readonly"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        class="block w-full rounded-lg border bg-white px-3 py-2.5 text-base text-brand-900 transition outline-none placeholder:text-brand-300 focus:ring-4 disabled:opacity-60 read-only:bg-brand-50 read-only:text-brand-700"
        :class="[
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
            : 'border-brand-100 focus:border-brand-500 focus:ring-brand-100',
          type === 'password' ? 'pr-20' : '',
        ]"
      />
      <button
        v-if="type === 'password'"
        type="button"
        class="absolute inset-y-0 right-0 px-3 text-sm text-brand-500 hover:text-brand-900"
        :aria-pressed="reveal"
        @click="reveal = !reveal"
      >
        {{ reveal ? 'Sembunyikan' : 'Lihat' }}
      </button>
    </div>
    <p v-if="error" :id="`${id}-error`" class="text-sm text-rose-600">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-sm text-brand-500">{{ hint }}</p>
  </div>
</template>
