<script setup lang="ts">
import { type ColorValue, hexColorSchema, THEME_COLOR_TOKENS, type Theme } from '@wedding/design-schema';

const props = withDefaults(
  defineProps<{ label: string; modelValue: ColorValue | undefined; theme: Theme; allowNone?: boolean }>(),
  { allowNone: false },
);
const emit = defineEmits<{ 'update:modelValue': [value: ColorValue | undefined] }>();
const id = useId();

const TOKEN_LABELS: Record<string, string> = {
  primary: 'Utama',
  secondary: 'Sekunder',
  accent: 'Aksen',
  background: 'Latar',
  surface: 'Permukaan',
  text: 'Teks',
  muted: 'Teks redup',
};

const isHex6 = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

const mode = computed(() => {
  if (props.modelValue === undefined) return 'none';
  return props.modelValue.startsWith('$') ? props.modelValue : 'custom';
});

/** The colour as it will be drawn. */
const swatch = computed(() => {
  const v = props.modelValue;
  if (!v) return 'transparent';
  return v.startsWith('$') ? props.theme.colors[v.slice(1) as keyof Theme['colors']] : v;
});

function onMode(value: string) {
  if (value === 'none') {
    emit('update:modelValue', undefined);
  } else if (value === 'custom') {
    emit('update:modelValue', (isHex6(swatch.value) ? swatch.value : '#000000') as ColorValue);
  } else {
    emit('update:modelValue', value as ColorValue);
  }
}

function onCustom(value: string) {
  if (hexColorSchema.safeParse(value).success) {
    emit('update:modelValue', value as ColorValue);
  }
}
</script>

<template>
  <div class="space-y-1">
    <label :for="id" class="block text-xs font-medium text-brand-700">{{ label }}</label>
    <div class="flex items-center gap-2">
      <span
        class="size-7 shrink-0 rounded-md border border-brand-100"
        :style="{ background: swatch }"
        aria-hidden="true"
      />
      <select
        :id="id"
        :value="mode"
        class="min-w-0 flex-1 rounded-md border border-brand-100 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-500"
        @change="onMode(($event.target as HTMLSelectElement).value)"
      >
        <option v-if="allowNone" value="none">Tanpa warna</option>
        <option v-for="token in THEME_COLOR_TOKENS" :key="token" :value="`$${token}`">
          Tema: {{ TOKEN_LABELS[token] }}
        </option>
        <option value="custom">Warna sendiri</option>
      </select>
      <input
        v-if="mode === 'custom'"
        type="color"
        :value="isHex6(swatch) ? swatch : '#000000'"
        :aria-label="`${label}: pilih warna`"
        class="size-8 shrink-0 cursor-pointer rounded-md border border-brand-100 bg-white p-0.5"
        @input="onCustom(($event.target as HTMLInputElement).value)"
      />
    </div>
  </div>
</template>
