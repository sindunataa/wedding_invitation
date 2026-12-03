import {
  ASSET_LIMITS,
  type AssetDto,
  type AssetListResponse,
  type AssetResponse,
  type AssetUrlMap,
} from '@wedding/types';

export interface UploadState {
  key: number;
  name: string;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

/** The uploaded photos of one wedding: list, upload (one request per file) and delete. */
export function useWeddingAssets(weddingId: MaybeRefOrGetter<string>) {
  const api = useApi();
  const url = () => `/weddings/${toValue(weddingId)}/assets`;

  const assets = ref<AssetDto[]>([]);
  const usage = ref<AssetListResponse['usage'] | null>(null);
  const loadError = ref('');
  const uploads = ref<UploadState[]>([]);
  let nextKey = 0;

  /** For resolving `asset:<id>` in the renderer and on the canvas. */
  const urlMap = computed<AssetUrlMap>(() =>
    Object.fromEntries(assets.value.map((a) => [a.id, { url: a.url, kind: a.kind, width: a.width, height: a.height }])),
  );

  async function load(): Promise<void> {
    loadError.value = '';
    try {
      const res = await api<AssetListResponse>(url());
      assets.value = res.assets;
      usage.value = res.usage;
    } catch (err) {
      loadError.value = apiErrorMessage(err);
    }
  }

  function precheck(file: File): string | null {
    const audio = (ASSET_LIMITS.acceptedAudioTypes as readonly string[]).includes(file.type);
    const image = (ASSET_LIMITS.acceptedMimeTypes as readonly string[]).includes(file.type);
    const video = (ASSET_LIMITS.acceptedVideoTypes as readonly string[]).includes(file.type);
    // Some systems report no type at all; then the server decides from the content.
    if (file.type && !audio && !image && !video) {
      return 'Format belum didukung (foto: JPG, PNG, WebP, AVIF, GIF; musik: MP3, M4A, OGG, WAV; video: MP4, MOV, WebM).';
    }
    const max = video ? ASSET_LIMITS.maxVideoBytes : audio ? ASSET_LIMITS.maxAudioBytes : ASSET_LIMITS.maxUploadBytes;
    if (file.size > max) {
      return `Lebih dari ${max / 1024 / 1024} MB.`;
    }
    return null;
  }

  /** Uploads files one after another; returns the ones that succeeded (newest first in `assets`). */
  async function upload(files: Iterable<File>): Promise<AssetDto[]> {
    const done: AssetDto[] = [];
    for (const file of files) {
      const state = reactive<UploadState>({ key: nextKey++, name: file.name, status: 'uploading' });
      uploads.value.push(state);
      const problem = precheck(file);
      if (problem) {
        Object.assign(state, { status: 'error', error: problem });
        continue;
      }
      try {
        const body = new FormData();
        body.append('file', file);
        const { asset } = await api<AssetResponse>(url(), { method: 'POST', body });
        assets.value = [asset, ...assets.value];
        if (usage.value) usage.value = { ...usage.value, count: usage.value.count + 1, bytes: usage.value.bytes + asset.sizeBytes };
        state.status = 'done';
        done.push(asset);
      } catch (err) {
        Object.assign(state, { status: 'error', error: apiErrorMessage(err) });
      }
    }
    // Keep failures visible; successful rows disappear after a moment.
    setTimeout(() => (uploads.value = uploads.value.filter((u) => u.status === 'error')), 2500);
    return done;
  }

  /** Throws the API error (409 = still used in the design) so the caller can offer "force". */
  async function remove(id: string, force = false): Promise<void> {
    await api(`${url()}/${id}`, { method: 'DELETE', query: force ? { force: '1' } : undefined });
    const removed = assets.value.find((a) => a.id === id);
    assets.value = assets.value.filter((a) => a.id !== id);
    if (usage.value && removed) {
      usage.value = { ...usage.value, count: usage.value.count - 1, bytes: usage.value.bytes - removed.sizeBytes };
    }
  }

  function clearFailedUploads() {
    uploads.value = uploads.value.filter((u) => u.status === 'uploading');
  }

  return { assets, usage, loadError, uploads, urlMap, load, upload, remove, clearFailedUploads };
}
