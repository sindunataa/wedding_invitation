<script setup lang="ts">
import QRCode from 'qrcode';

/**
 * A QR code as an SVG image. Rendered in the browser (the first server HTML shows a blank square of
 * the same size), dark on light for reliable scanning whatever the invitation's colours.
 */
const props = withDefaults(defineProps<{ text: string; dark?: string; light?: string; label?: string }>(), {
  dark: '#111111',
  light: '#ffffff',
  label: 'Kode QR',
});

const src = ref('');
watchEffect(async () => {
  if (import.meta.server) return;
  const svg = await QRCode.toString(props.text, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: props.dark, light: props.light },
  });
  src.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
});
</script>

<template>
  <img v-if="src" :src="src" :alt="label" class="block aspect-square w-full" draggable="false" />
  <div v-else class="aspect-square w-full" :style="{ background: light }" :aria-label="label" role="img" />
</template>
