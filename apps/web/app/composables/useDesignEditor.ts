import type { DesignDocument } from '@wedding/design-schema';
import { cloneJson, History } from '@wedding/editor';
import type { DesignResponse, SaveDesignResponse } from '@wedding/types';

/** Wait this long after the last change before saving (typing, dragging, colour picking). */
export const AUTOSAVE_DELAY_MS = 800;

export type DesignSaveStatus =
  | 'loading'
  | 'saved' // server has exactly what is on screen
  | 'pending' // local changes waiting for the debounce
  | 'saving'
  | 'error' // last save failed; changes are kept and retried on the next edit or retry()
  | 'conflict'; // someone saved elsewhere; reload needed

/**
 * Working copy of a wedding's design with debounced autosave.
 * - Edits go through `update()`, which records an undo step, mutates the local copy and schedules
 *   a save. `version` increases on every change so views (the canvas) know when to redraw.
 * - Saves never overlap: a change during a save is sent right after it finishes.
 * - Each save carries the revision it is based on; a 409 stops autosave until `reload()`.
 */
export function useDesignEditor(weddingId: MaybeRefOrGetter<string>) {
  const api = useApi();

  const document = ref<DesignDocument | null>(null);
  const revision = ref(0);
  const updatedAt = ref<string | null>(null);
  const status = ref<DesignSaveStatus>('loading');
  const errorMessage = ref('');
  /** Bumped on every change of `document` (edit, undo, load) so views can redraw. */
  const version = ref(0);

  const history = new History<DesignDocument>({ clone: cloneJson, limit: 100, coalesceMs: 600 });
  const historyTick = ref(0);
  const canUndo = computed(() => historyTick.value >= 0 && history.canUndo);
  const canRedo = computed(() => historyTick.value >= 0 && history.canRedo);

  let timer: ReturnType<typeof setTimeout> | undefined;
  let dirty = false;
  let inFlight: Promise<void> | null = null;

  const url = () => `/weddings/${toValue(weddingId)}/design`;

  function apply(design: DesignResponse['design']) {
    document.value = design.document;
    history.clear();
    historyTick.value++;
    version.value++;
    revision.value = design.revision;
    updatedAt.value = design.updatedAt;
    dirty = false;
    status.value = 'saved';
    errorMessage.value = '';
  }

  async function load(): Promise<void> {
    clearTimeout(timer);
    status.value = 'loading';
    try {
      apply((await api<DesignResponse>(url())).design);
    } catch (err) {
      status.value = 'error';
      errorMessage.value = apiErrorMessage(err);
    }
  }

  function changed(): void {
    version.value++;
    dirty = true;
    if (status.value !== 'saving') {
      status.value = 'pending';
    }
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
  }

  const editable = () =>
    document.value !== null && status.value !== 'conflict' && status.value !== 'loading';

  /**
   * Mutate the design; autosave follows.
   * - `coalesce`: edits with the same key in quick succession are one undo step (typing).
   * - `record: false`: no undo step (automatic corrections such as measured text height).
   */
  function update(
    mutate: (doc: DesignDocument) => void,
    options: { coalesce?: string; record?: boolean } = {},
  ): void {
    if (!editable()) {
      return;
    }
    if (options.record !== false) {
      history.record(document.value!, options.coalesce);
      historyTick.value++;
    }
    mutate(document.value!);
    changed();
  }

  function undo(): void {
    if (!editable()) return;
    const previous = history.undo(document.value!);
    if (previous) {
      document.value = previous;
      historyTick.value++;
      changed();
    }
  }

  function redo(): void {
    if (!editable()) return;
    const next = history.redo(document.value!);
    if (next) {
      document.value = next;
      historyTick.value++;
      changed();
    }
  }

  /** Save now (also used before leaving the page and before restoring a version). */
  async function flush(): Promise<void> {
    clearTimeout(timer);
    if (inFlight) {
      await inFlight;
    }
    if (!dirty || !document.value || status.value === 'conflict') {
      return;
    }

    dirty = false;
    status.value = 'saving';
    const body = { revision: revision.value, document: document.value };
    inFlight = (async () => {
      try {
        const res = await api<SaveDesignResponse>(url(), { method: 'PUT', body });
        revision.value = res.revision;
        updatedAt.value = res.updatedAt;
        errorMessage.value = '';
        status.value = dirty ? 'pending' : 'saved';
      } catch (err) {
        dirty = true;
        if (apiStatus(err) === 409) {
          status.value = 'conflict';
        } else {
          status.value = 'error';
          // 402: the published invitation would go over its plan; say what exactly.
          errorMessage.value = [apiErrorMessage(err), ...(apiStatus(err) === 402 ? apiErrorList(err) : [])].join(' · ');
        }
      } finally {
        inFlight = null;
      }
    })();
    await inFlight;

    // Changes made while saving go out right away (but not after an error or a conflict).
    // The cast re-reads the status the request above may have changed.
    if (dirty && (status.value as DesignSaveStatus) === 'pending') {
      await flush();
    }
  }

  const hasUnsavedChanges = computed(() => ['pending', 'saving', 'error'].includes(status.value));

  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (hasUnsavedChanges.value) {
      event.preventDefault();
    }
  }

  onMounted(() => {
    window.addEventListener('beforeunload', onBeforeUnload);
    void load();
  });
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', onBeforeUnload);
    void flush();
  });

  return {
    document,
    version,
    revision,
    updatedAt,
    status,
    errorMessage,
    hasUnsavedChanges,
    update,
    undo,
    redo,
    canUndo,
    canRedo,
    flush,
    retry: flush,
    reload: load,
    /** Replace the working copy with a design the server just returned (e.g. after a restore). */
    apply,
  };
}
