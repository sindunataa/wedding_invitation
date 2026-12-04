import {
  type DesignDocument,
  type DesignElement,
  type ImageElement,
  type PlaceholderData,
  resolveColor,
  resolveFont,
  resolvePlaceholders,
  type ShapeElement,
  type TextElement,
  type Theme,
  type WidgetElement,
} from '@wedding/design-schema';
import { fitImage, fromCenterBox, type Geometry, scaledFontSize } from '@wedding/editor';
import { type AssetUrlMap, resolveImageSrc, streamPlatform, videoEmbed } from '@wedding/types';
import type { Canvas, FabricObject, Rect, Textbox } from 'fabric';
import type { Ref } from 'vue';

type FabricModule = typeof import('fabric');

export interface FabricSectionOptions {
  canvasEl: Ref<HTMLCanvasElement | null>;
  document: Ref<DesignDocument | null>;
  /** Changes whenever `document` changed (see useDesignEditor). */
  version: Ref<number>;
  sectionId: Ref<string | null>;
  zoom: Ref<number>;
  selectedId: Ref<string | null>;
  placeholderData: Ref<PlaceholderData>;
  /** URLs of uploaded images, for `asset:<id>` sources (ornaments need no lookup). */
  assets: Ref<AssetUrlMap>;
  /** The user moved, resized or rotated an element on the canvas. */
  onTransform: (elementId: string, geometry: Geometry, fontSize?: number) => void;
  /** The user finished editing a text in place. */
  onTextEdit: (elementId: string, content: string) => void;
  /** Measured text heights that differ from the stored ones (applied without an undo step). */
  onMeasuredHeights: (heights: Array<{ id: string; height: number; y: number }>) => void;
}

/** Placeholder shown for images that cannot be drawn (missing asset or failed URL). */
const IMAGE_PLACEHOLDER_FILL = '#e9e2d6';

function displayText(el: TextElement, data: PlaceholderData): string {
  const text = resolvePlaceholders(el.content, data, { missing: 'keep' });
  switch (el.style.textTransform) {
    case 'uppercase':
      return text.toUpperCase();
    case 'lowercase':
      return text.toLowerCase();
    case 'capitalize':
      return text.replace(/(^|\s)(\p{L})/gu, (_m, space: string, ch: string) => space + ch.toUpperCase());
    default:
      return text;
  }
}

/** Fabric object kind needed for an element; a change (e.g. rect -> ellipse) recreates the object. */
function kindOf(el: DesignElement): string {
  return el.type === 'shape' ? `shape:${el.shape === 'line' ? 'rect' : el.shape}` : el.type;
}

/** Short description under a widget's name on the canvas. */
function widgetDetail(el: WidgetElement): string {
  const w = el.widget;
  switch (w.kind) {
    case 'countdown':
    case 'map':
      return `Acara: ${w.event}`;
    case 'gallery':
      return `${w.images.length} foto · ${w.layout === 'grid' ? `grid ${w.columns} kolom` : 'geser'}`;
    case 'music':
      return w.src ? 'Audio terpasang' : 'Pilih audio di tab Media';
    case 'gift':
      return `${w.accounts.length} rekening${w.address ? ' + alamat' : ''}`;
    case 'story':
      return `${w.items.length} cerita`;
    case 'rsvp':
      return [w.allowMaybe && 'Hadir / Tidak / Ragu', w.askPax && 'jumlah orang'].filter(Boolean).join(' · ') || 'Hadir / Tidak';
    case 'wishes':
      return [w.allowAudio && `VN ${w.maxAudioSeconds} dtk`, w.allowVideo && `video ${w.maxVideoSeconds} dtk`].filter(Boolean).join(' · ') || 'Teks saja';
    case 'stream':
      return w.url ? `${streamPlatform(w.url) ?? 'Link'} · acara ${w.event}` : 'Tempel link siaran';
    case 'video':
      return w.url ? (videoEmbed(w.url) ? `${videoEmbed(w.url)!.provider === 'youtube' ? 'YouTube' : 'Vimeo'}${w.caption ? ` · ${w.caption}` : ''}` : 'Link belum dikenali') : 'Tempel link YouTube/Vimeo';
    case 'dresscode':
      return `${w.colors.length} warna`;
  }
}

/** Offscreen drawing used as the fill of a widget's placeholder box (cached per look). */
const widgetCanvases = new Map<string, HTMLCanvasElement>();
function widgetCanvas(el: WidgetElement, theme: Theme): HTMLCanvasElement {
  const w = Math.max(1, Math.round(el.width));
  const h = Math.max(1, Math.round(el.height));
  const title = `${WIDGET_ICONS[el.widget.kind]}  ${WIDGET_LABELS[el.widget.kind]}`;
  const detail = widgetDetail(el);
  const surface = resolveColor(el.style.surface, theme);
  const accent = resolveColor(el.style.accent, theme);
  const key = [w, h, title, detail, surface, accent].join('|');
  let canvas = widgetCanvases.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = surface;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 10]);
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = Math.max(18, Math.min(48, w / 12, h / 4));
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillText(title, w / 2, h / 2 - size * 0.6, w - 24);
    ctx.font = `${size * 0.6}px system-ui, sans-serif`;
    ctx.fillText(detail, w / 2, h / 2 + size * 0.6, w - 24);
    if (widgetCanvases.size > 200) widgetCanvases.clear();
    widgetCanvases.set(key, canvas);
  }
  return canvas;
}

/**
 * Draws one section of the design on a Fabric canvas and reports user edits back.
 * The Design JSON stays the source of truth: every change goes through the callbacks, the editor
 * updates the document, and `sync()` brings the canvas in line again.
 */
export function useFabricSection(options: FabricSectionOptions) {
  let fabric: FabricModule | null = null;
  let canvas: Canvas | null = null;

  const objects = new Map<string, FabricObject>();
  const idOf = new WeakMap<FabricObject, string>();
  const kindOfObject = new WeakMap<FabricObject, string>();
  /** Images by URL; null = failed to load. */
  const images = new Map<string, HTMLImageElement | null>();
  const loadingImages = new Set<string>();

  /** True while we change the canvas ourselves, so selection events are not echoed back. */
  let syncing = false;
  let editingId: string | null = null;
  let currentSectionId: string | null = null;

  const ready = ref(false);

  // ------------------------------------------------------------ creation

  function create(el: DesignElement): FabricObject {
    const f = fabric!;
    const common = {
      originX: 'center' as const,
      originY: 'center' as const,
      strokeUniform: true,
      objectCaching: true,
      transparentCorners: false,
      cornerColor: '#ffffff',
      cornerStrokeColor: '#5e4d38',
      borderColor: '#5e4d38',
      cornerStyle: 'circle' as const,
    };
    let obj: FabricObject;
    if (el.type === 'text') {
      obj = new f.Textbox('', { ...common, editable: true, splitByGrapheme: false });
    } else if (el.type === 'shape' && el.shape === 'ellipse') {
      obj = new f.Ellipse({ ...common });
    } else {
      obj = new f.Rect({ ...common });
    }
    if (el.type === 'shape' && el.shape === 'line') {
      // A line only stretches along its length.
      obj.setControlsVisibility({ mt: false, mb: false, tl: false, tr: false, bl: false, br: false });
    }
    idOf.set(obj, el.id);
    kindOfObject.set(obj, kindOf(el));
    return obj;
  }

  // ------------------------------------------------------------ applying element props

  function applyCommon(obj: FabricObject, el: DesignElement, centerY: number) {
    const locked = el.locked;
    obj.set({
      left: el.x + el.width / 2,
      top: centerY,
      angle: el.rotation,
      opacity: el.opacity,
      visible: !el.hidden,
      scaleX: 1,
      scaleY: 1,
      lockMovementX: locked,
      lockMovementY: locked,
      lockRotation: locked,
      lockScalingX: locked,
      lockScalingY: locked,
      hasControls: !locked,
      hoverCursor: locked ? 'default' : 'move',
    });
  }

  /** Returns the measured height when it differs from the stored one. */
  function applyText(obj: Textbox, el: TextElement, doc: DesignDocument): number | undefined {
    const s = el.style;
    obj.set({
      text: displayText(el, options.placeholderData.value),
      width: el.width,
      fontSize: s.fontSize,
      fontFamily: resolveFont(s.fontFamily, doc.theme),
      fontWeight: s.fontWeight,
      fontStyle: s.fontStyle,
      fill: resolveColor(s.color, doc.theme),
      textAlign: s.textAlign,
      lineHeight: s.lineHeight,
      // Fabric spacing is in 1/1000 em; ours is in design units.
      charSpacing: (s.letterSpacing / s.fontSize) * 1000,
    });
    obj.initDimensions();
    const height = obj.height;
    // Keep the top edge where the user put it while the height follows the text.
    applyCommon(obj, el, el.y + height / 2);
    return Math.abs(height - el.height) > 0.5 ? height : undefined;
  }

  function applyShape(obj: FabricObject, el: ShapeElement, doc: DesignDocument) {
    const theme = doc.theme;
    const dash =
      el.stroke?.style === 'dashed'
        ? [el.stroke.width * 3, el.stroke.width * 2]
        : el.stroke?.style === 'dotted'
          ? [el.stroke.width, el.stroke.width * 1.5]
          : undefined;
    if (el.shape === 'line') {
      const thickness = Math.max(1, el.stroke?.width ?? el.height);
      obj.set({
        width: el.width,
        height: thickness,
        fill: resolveColor(el.stroke?.color ?? el.fill ?? '$text', theme),
        stroke: undefined,
        strokeWidth: 0,
      });
      applyCommon(obj, el, el.y + el.height / 2);
      return;
    }
    const style = {
      fill: el.fill ? resolveColor(el.fill, theme) : 'transparent',
      stroke: el.stroke ? resolveColor(el.stroke.color, theme) : undefined,
      strokeWidth: el.stroke?.width ?? 0,
      strokeDashArray: dash,
    };
    if (el.shape === 'ellipse') {
      obj.set({ ...style, rx: el.width / 2, ry: el.height / 2 });
    } else {
      const radius = Math.min(el.borderRadius, el.width / 2, el.height / 2);
      obj.set({ ...style, width: el.width, height: el.height, rx: radius, ry: radius });
    }
    applyCommon(obj, el, el.y + el.height / 2);
  }

  function imageUrl(el: ImageElement): string | null {
    const doc = options.document.value;
    return doc ? resolveImageSrc(el.src, options.assets.value, doc.theme) : null;
  }

  /** An uploaded video in a photo slot: the canvas shows an early frame of it as a still. */
  function isVideo(el: ImageElement): boolean {
    return el.src.startsWith('asset:') && options.assets.value[el.src.slice('asset:'.length)]?.kind === 'video';
  }

  function requestVideoFrame(url: string) {
    if (images.has(url) || loadingImages.has(url)) return;
    loadingImages.add(url);
    const video = document.createElement('video');
    const done = (img: HTMLImageElement | null) => {
      loadingImages.delete(url);
      images.set(url, img);
      video.removeAttribute('src');
      video.load();
      sync();
    };
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.preload = 'auto';
    video.onloadeddata = () => {
      video.currentTime = Math.min(0.1, (video.duration || 0) / 2);
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')!.drawImage(video, 0, 0);
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = () => done(null);
        img.src = canvas.toDataURL('image/jpeg', 0.8);
      } catch {
        done(null); // a video served without CORS cannot be read back
      }
    };
    video.onerror = () => done(null);
    video.src = url;
  }

  function requestImage(url: string) {
    if (images.has(url) || loadingImages.has(url)) return;
    loadingImages.add(url);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadingImages.delete(url);
      images.set(url, img);
      sync();
    };
    img.onerror = () => {
      loadingImages.delete(url);
      images.set(url, null);
      sync();
    };
    img.src = url;
  }

  function applyImage(obj: Rect, el: ImageElement) {
    const f = fabric!;
    const radius = Math.min(el.borderRadius, el.width / 2, el.height / 2);
    const url = imageUrl(el);
    const img = url ? images.get(url) : null;
    if (url && img === undefined) (isVideo(el) ? requestVideoFrame : requestImage)(url);

    let fill: string | InstanceType<FabricModule['Pattern']> = IMAGE_PLACEHOLDER_FILL;
    if (img) {
      const fit = fitImage(el.fit, img.naturalWidth, img.naturalHeight, el.width, el.height);
      const offsetX = el.fit === 'contain' ? (el.width - img.naturalWidth * fit.scaleX) / 2 : 0;
      const offsetY = el.fit === 'contain' ? (el.height - img.naturalHeight * fit.scaleY) / 2 : 0;
      fill = new f.Pattern({
        source: img,
        repeat: 'no-repeat',
        // Pattern space starts at the object's top-left corner.
        patternTransform: [
          fit.scaleX,
          0,
          0,
          fit.scaleY,
          offsetX - fit.cropX * fit.scaleX,
          offsetY - fit.cropY * fit.scaleY,
        ],
      });
    }
    obj.set({
      width: el.width,
      height: el.height,
      rx: radius,
      ry: radius,
      fill,
      stroke: img ? undefined : '#c9b79c',
      strokeWidth: img ? 0 : 2,
      strokeDashArray: img ? undefined : [12, 8],
    });
    applyCommon(obj, el, el.y + el.height / 2);
  }

  function applyWidget(obj: Rect, el: WidgetElement, doc: DesignDocument) {
    obj.set({
      width: el.width,
      height: el.height,
      rx: 16,
      ry: 16,
      fill: new fabric!.Pattern({ source: widgetCanvas(el, doc.theme), repeat: 'no-repeat' }),
      stroke: undefined,
      strokeWidth: 0,
    });
    applyCommon(obj, el, el.y + el.height / 2);
  }

  // ------------------------------------------------------------ sync

  function sync() {
    const doc = options.document.value;
    if (!canvas || !fabric || !doc) return;
    const section = doc.sections.find((s) => s.id === options.sectionId.value);

    syncing = true;
    try {
      if (currentSectionId !== (section?.id ?? null)) {
        // Switching sections: start from an empty canvas.
        canvas.discardActiveObject();
        for (const obj of objects.values()) canvas.remove(obj);
        objects.clear();
        editingId = null;
        currentSectionId = section?.id ?? null;
      }
      if (!section) {
        canvas.requestRenderAll();
        return;
      }

      const zoom = options.zoom.value;
      canvas.setDimensions({ width: doc.canvas.width * zoom, height: section.height * zoom });
      canvas.setZoom(zoom);
      canvas.backgroundColor = resolveColor(section.background.color ?? '$background', doc.theme);

      const measured: Array<{ id: string; height: number; y: number }> = [];
      const seen = new Set<string>();
      section.elements.forEach((el, index) => {
        seen.add(el.id);
        let obj = objects.get(el.id);
        if (obj && kindOfObject.get(obj) !== kindOf(el)) {
          canvas!.remove(obj);
          obj = undefined;
        }
        if (!obj) {
          obj = create(el);
          objects.set(el.id, obj);
          canvas!.add(obj);
        }
        if (el.id !== editingId) {
          if (el.type === 'text') {
            const height = applyText(obj as Textbox, el, doc);
            if (height !== undefined) measured.push({ id: el.id, height, y: el.y });
          } else if (el.type === 'shape') {
            applyShape(obj, el, doc);
          } else if (el.type === 'widget') {
            applyWidget(obj as Rect, el, doc);
          } else {
            applyImage(obj as Rect, el);
          }
          obj.setCoords();
        }
        if (canvas!.getObjects().indexOf(obj) !== index) {
          canvas!.moveObjectTo(obj, index);
        }
      });
      for (const [id, obj] of objects) {
        if (!seen.has(id)) {
          canvas.remove(obj);
          objects.delete(id);
        }
      }

      selectOnCanvas(options.selectedId.value);
      canvas.requestRenderAll();
      if (measured.length) {
        queueMicrotask(() => options.onMeasuredHeights(measured));
      }
    } finally {
      syncing = false;
    }
  }

  function selectOnCanvas(id: string | null) {
    if (!canvas) return;
    const obj = id ? objects.get(id) : undefined;
    const active = canvas.getActiveObject();
    if (obj && obj.visible) {
      if (active !== obj) canvas.setActiveObject(obj);
    } else if (active && !(active as Textbox).isEditing) {
      canvas.discardActiveObject();
    }
  }

  // ------------------------------------------------------------ user edits

  function onModified(obj: FabricObject | undefined) {
    const id = obj ? idOf.get(obj) : undefined;
    const doc = options.document.value;
    if (!obj || !id || !doc) return;
    const ref = doc.sections.flatMap((s) => s.elements).find((e) => e.id === id);
    if (!ref) return;

    const width = obj.width * obj.scaleX;
    const height = obj.height * obj.scaleY;
    const geometry = fromCenterBox({ cx: obj.left, cy: obj.top, width, height, angle: obj.angle });
    if (ref.type === 'shape' && ref.shape === 'line') {
      // The line's thickness comes from its stroke, not from dragging.
      geometry.height = ref.height;
      geometry.y = Math.round((obj.top - ref.height / 2) * 100) / 100;
    }
    const fontSize = ref.type === 'text' && obj.scaleY !== 1 ? scaledFontSize(ref.style.fontSize, obj.scaleY) : undefined;
    options.onTransform(id, geometry, fontSize);
  }

  onMounted(async () => {
    fabric = await import('fabric');
    const el = options.canvasEl.value;
    if (!el) return;
    canvas = new fabric.Canvas(el, {
      preserveObjectStacking: true,
      // Multi-select and groups come with the advanced editor (Phase 11).
      selection: false,
      enableRetinaScaling: true,
      fireRightClick: false,
    });

    canvas.on('selection:created', (e) => {
      if (!syncing) options.selectedId.value = idOf.get(e.selected[0]!) ?? null;
    });
    canvas.on('selection:updated', (e) => {
      if (!syncing) options.selectedId.value = idOf.get(e.selected[0]!) ?? null;
    });
    canvas.on('selection:cleared', () => {
      if (!syncing) options.selectedId.value = null;
    });
    canvas.on('object:modified', (e) => onModified(e.target));
    canvas.on('text:editing:entered', (e) => {
      const obj = e.target as Textbox;
      const id = idOf.get(obj);
      const el = options.document.value?.sections.flatMap((s) => s.elements).find((x) => x.id === id);
      if (!id || el?.type !== 'text') return;
      editingId = id;
      // Edit the raw text (with {{placeholders}}), not the filled-in preview.
      obj.set({ text: el.content });
      obj.initDimensions();
      canvas!.requestRenderAll();
    });
    canvas.on('text:editing:exited', (e) => {
      const obj = e.target as Textbox;
      const id = idOf.get(obj);
      editingId = null;
      if (id) options.onTextEdit(id, obj.text ?? '');
      sync();
    });

    ready.value = true;
    sync();

    // Measure text again once the real fonts are available.
    const doc = options.document.value;
    if (doc) {
      const families = new Set<string>(Object.values(doc.theme.fonts));
      for (const s of doc.sections) {
        for (const e of s.elements) if (e.type === 'text') families.add(resolveFont(e.style.fontFamily, doc.theme));
      }
      await loadFonts(families);
      fabric.cache.clearFontCache();
      sync();
    }
  });

  watch([options.version, options.sectionId, options.zoom, options.placeholderData, options.assets], () => sync());
  watch(options.selectedId, (id) => {
    if (syncing || !canvas) return;
    syncing = true;
    try {
      selectOnCanvas(id);
      canvas.requestRenderAll();
    } finally {
      syncing = false;
    }
  });

  onBeforeUnmount(() => {
    void canvas?.dispose();
    canvas = null;
  });

  return {
    ready,
    /** True while a text is being edited in place (keyboard shortcuts must stay out of the way). */
    isEditingText: () => editingId !== null,
    /** Loads fonts that newly appear in the design and redraws. */
    async refreshFonts(families: Iterable<string>) {
      await loadFonts(families);
      fabric?.cache.clearFontCache();
      sync();
    },
  };
}
