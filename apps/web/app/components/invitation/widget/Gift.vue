<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';

const props = defineProps<{ widget: Extract<Widget, { kind: 'gift' }>; interactive: boolean }>();

const copied = ref<string | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
async function copy(key: string, text: string) {
  if (!props.interactive) return;
  try {
    await navigator.clipboard.writeText(text);
    copied.value = key;
    clearTimeout(timer);
    timer = setTimeout(() => (copied.value = null), 2000);
  } catch {
    copied.value = null;
  }
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="w-scroll w-gift">
    <div v-for="(acc, i) in widget.accounts" :key="i" class="w-card w-gift__card">
      <p class="w-gift__provider">{{ acc.provider }}</p>
      <p class="w-gift__number">{{ acc.number }}</p>
      <p class="w-gift__holder">a.n. {{ acc.holder }}</p>
      <button type="button" class="w-button" @click="copy(`acc-${i}`, acc.number.replace(/\s+/g, ''))">
        {{ copied === `acc-${i}` ? 'Tersalin ✓' : 'Salin nomor' }}
      </button>
    </div>
    <div v-if="widget.address" class="w-card w-gift__card">
      <p class="w-gift__provider">Kirim hadiah</p>
      <p class="w-gift__address">{{ widget.address }}</p>
      <button type="button" class="w-button" @click="copy('address', widget.address)">
        {{ copied === 'address' ? 'Tersalin ✓' : 'Salin alamat' }}
      </button>
    </div>
    <p v-if="!widget.accounts.length && !widget.address" class="w-card">Tambahkan rekening atau alamat di editor.</p>
  </div>
</template>

<style>
.w-gift {
  display: flex;
  flex-direction: column;
  gap: 0.6em;
}
.w-gift__card {
  text-align: center;
}
.w-gift__card p {
  margin: 0;
}
.w-gift__provider {
  font-family: var(--w-heading);
  font-weight: 700;
  color: var(--w-accent);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.w-gift__number {
  margin: 0.2em 0 !important;
  font-size: 1.3em;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.05em;
}
.w-gift__holder,
.w-gift__address {
  margin-bottom: 0.6em !important;
  color: var(--w-muted);
  white-space: pre-line;
}
</style>
