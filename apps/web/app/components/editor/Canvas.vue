<script setup lang="ts">
import type { DesignDocument, PlaceholderData } from '@wedding/design-schema';
import type { Geometry } from '@wedding/editor';
import type { AssetUrlMap } from '@wedding/types';

const props = defineProps<{
  document: DesignDocument | null;
  version: number;
  sectionId: string | null;
  /** 'fit' = as wide as the available space allows (max 100 %). */
  zoom: number | 'fit';
  placeholderData: PlaceholderData;
  assets: AssetUrlMap;
}>();
const selectedId = defineModel<string | null>('selectedId', { default: null });
const emit = defineEmits<{
  transform: [id: string, geometry: Geometry, fontSize?: number];
  textEdit: [id: string, content: string];
  measuredHeights: [heights: Array<{ id: string; height: number; y: number }>];
}>();

const container = ref<HTMLDivElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
const containerWidth = ref(800);

let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) containerWidth.value = entry.contentRect.width;
  });
  if (container.value) observer.observe(container.value);
});
onBeforeUnmount(() => observer?.disconnect());

const effectiveZoom = computed(() => {
  if (props.zoom !== 'fit') return props.zoom;
  const designWidth = props.document?.canvas.width ?? 1080;
  return Math.max(0.1, Math.min(1, (containerWidth.value - 48) / designWidth));
});

const fabricSection = useFabricSection({
  canvasEl,
  document: toRef(props, 'document'),
  version: toRef(props, 'version'),
  sectionId: toRef(props, 'sectionId'),
  zoom: effectiveZoom,
  selectedId,
  placeholderData: toRef(props, 'placeholderData'),
  assets: toRef(props, 'assets'),
  onTransform: (id, geometry, fontSize) => emit('transform', id, geometry, fontSize),
  onTextEdit: (id, content) => emit('textEdit', id, content),
  onMeasuredHeights: (heights) => emit('measuredHeights', heights),
});

defineExpose({
  isEditingText: fabricSection.isEditingText,
  refreshFonts: fabricSection.refreshFonts,
  effectiveZoom,
});
</script>

<template>
  <div ref="container" class="h-full w-full overflow-auto">
    <div class="flex min-h-full min-w-fit items-start justify-center p-6">
      <div class="shadow-lg ring-1 ring-brand-100">
        <canvas ref="canvasEl" />
      </div>
    </div>
  </div>
</template>
