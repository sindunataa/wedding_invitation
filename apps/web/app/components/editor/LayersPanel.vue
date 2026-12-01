<script setup lang="ts">
import type { DesignElement } from '@wedding/design-schema';
import type { LayerMove } from '@wedding/editor';

const props = defineProps<{ elements: DesignElement[]; selectedId: string | null }>();
const emit = defineEmits<{
  select: [id: string];
  toggleHidden: [id: string];
  toggleLocked: [id: string];
  move: [id: string, move: LayerMove];
}>();

/** Top layer first, like every design tool. */
const layers = computed(() => [...props.elements].reverse());

function label(el: DesignElement): string {
  if (el.name) return el.name;
  if (el.type === 'text') return el.content.replace(/\s+/g, ' ').slice(0, 40) || 'Teks kosong';
  if (el.type === 'image') return el.alt || 'Gambar';
  if (el.type === 'widget') return WIDGET_LABELS[el.widget.kind];
  return { rect: 'Kotak', ellipse: 'Lingkaran', line: 'Garis' }[el.shape];
}

const icon = (el: DesignElement) =>
  el.type === 'text'
    ? 'T'
    : el.type === 'image'
      ? '▣'
      : el.type === 'widget'
        ? WIDGET_ICONS[el.widget.kind]
        : el.shape === 'ellipse'
          ? '●'
          : el.shape === 'line'
            ? '—'
            : '■';
</script>

<template>
  <div class="space-y-3">
    <p v-if="!elements.length" class="text-sm text-brand-500">Section ini masih kosong.</p>
    <ol v-else class="space-y-0.5">
      <li
        v-for="el in layers"
        :key="el.id"
        class="flex items-center gap-1 rounded-lg pr-1"
        :class="el.id === selectedId ? 'bg-brand-100' : 'hover:bg-brand-50'"
      >
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm"
          :class="[el.hidden ? 'text-brand-300' : 'text-brand-900', el.id === selectedId ? 'font-semibold' : '']"
          @click="emit('select', el.id)"
        >
          <span class="w-4 shrink-0 text-center text-xs text-brand-500" aria-hidden="true">{{ icon(el) }}</span>
          <span class="truncate">{{ label(el) }}</span>
        </button>
        <button
          type="button"
          class="rounded px-1.5 py-1 text-xs"
          :class="el.hidden ? 'text-brand-300' : 'text-brand-500 hover:text-brand-900'"
          :aria-pressed="el.hidden"
          :title="el.hidden ? 'Tampilkan' : 'Sembunyikan'"
          :aria-label="`${el.hidden ? 'Tampilkan' : 'Sembunyikan'} ${label(el)}`"
          @click="emit('toggleHidden', el.id)"
        >
          {{ el.hidden ? 'Tampil' : 'Sembunyi' }}
        </button>
        <button
          type="button"
          class="rounded px-1.5 py-1 text-xs"
          :class="el.locked ? 'font-semibold text-brand-900' : 'text-brand-500 hover:text-brand-900'"
          :aria-pressed="el.locked"
          :aria-label="`${el.locked ? 'Buka kunci' : 'Kunci'} ${label(el)}`"
          @click="emit('toggleLocked', el.id)"
        >
          {{ el.locked ? 'Terkunci' : 'Kunci' }}
        </button>
      </li>
    </ol>

    <div v-if="selectedId" class="grid grid-cols-2 gap-1 border-t border-brand-100 pt-3">
      <UiButton variant="secondary" @click="emit('move', selectedId, 'front')">Paling depan</UiButton>
      <UiButton variant="secondary" @click="emit('move', selectedId, 'back')">Paling belakang</UiButton>
      <UiButton variant="ghost" @click="emit('move', selectedId, 'forward')">Maju 1</UiButton>
      <UiButton variant="ghost" @click="emit('move', selectedId, 'backward')">Mundur 1</UiButton>
    </div>
  </div>
</template>
