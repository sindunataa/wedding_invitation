import { WISH_LIMITS } from '@wedding/types';

export type RecorderKind = 'audio' | 'video';
export type RecorderState = 'idle' | 'requesting' | 'recording' | 'recorded' | 'error';

/** Formats in order of preference; Chrome/Android pick WebM/Opus, Safari/iOS MP4. */
const MIME_CANDIDATES: Record<RecorderKind, string[]> = {
  audio: ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'],
  video: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'],
};

/** File extension for an uploaded recording, from its MIME type. */
export function recordingExtension(type: string): string {
  if (type.includes('mp4')) return type.startsWith('audio') ? 'm4a' : 'mp4';
  if (type.includes('ogg')) return 'ogg';
  return 'webm';
}

/**
 * Records a voice note or a short front-camera video in the browser (MediaRecorder).
 * Stops by itself at `maxSeconds`; the result can be played back, recorded again or discarded.
 */
export function useRecorder() {
  const state = ref<RecorderState>('idle');
  const error = ref('');
  const elapsedMs = ref(0);
  const durationMs = ref(0);
  const blob = shallowRef<Blob | null>(null);
  const blobUrl = ref<string | null>(null);
  /** Live camera/microphone stream (for the round preview while recording). */
  const stream = shallowRef<MediaStream | null>(null);

  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let discard = false;
  let tick: ReturnType<typeof setInterval> | undefined;
  let limit: ReturnType<typeof setTimeout> | undefined;

  const supported = computed(
    () => import.meta.client && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
  );

  function stopTracks() {
    stream.value?.getTracks().forEach((t) => t.stop());
    stream.value = null;
  }

  function clearTimers() {
    clearInterval(tick);
    clearTimeout(limit);
  }

  function clearResult() {
    if (blobUrl.value) URL.revokeObjectURL(blobUrl.value);
    blobUrl.value = null;
    blob.value = null;
    durationMs.value = 0;
    elapsedMs.value = 0;
  }

  async function start(kind: RecorderKind, maxSeconds: number): Promise<void> {
    reset();
    if (!supported.value) {
      state.value = 'error';
      error.value = 'Browser ini belum bisa merekam. Coba Chrome atau Safari terbaru.';
      return;
    }
    state.value = 'requesting';
    try {
      stream.value = await navigator.mediaDevices.getUserMedia(
        kind === 'video'
          ? { video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } }, audio: { echoCancellation: true } }
          : { audio: { echoCancellation: true, noiseSuppression: true } },
      );
    } catch (err) {
      state.value = 'error';
      error.value =
        (err as DOMException)?.name === 'NotAllowedError'
          ? `Izin ${kind === 'video' ? 'kamera & mikrofon' : 'mikrofon'} ditolak. Izinkan di pengaturan browser lalu coba lagi.`
          : `${kind === 'video' ? 'Kamera' : 'Mikrofon'} tidak bisa dibuka.`;
      return;
    }

    const mimeType = MIME_CANDIDATES[kind].find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
    try {
      recorder = new MediaRecorder(stream.value, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: WISH_LIMITS.recorderAudioBps,
        ...(kind === 'video' ? { videoBitsPerSecond: WISH_LIMITS.recorderVideoBps } : {}),
      });
    } catch {
      stopTracks();
      state.value = 'error';
      error.value = 'Perekaman tidak didukung di browser ini.';
      return;
    }

    chunks = [];
    discard = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      clearTimers();
      stopTracks();
      if (discard) return;
      durationMs.value = Date.now() - startedAt;
      blob.value = new Blob(chunks, { type: recorder?.mimeType || mimeType || `${kind}/webm` });
      blobUrl.value = URL.createObjectURL(blob.value);
      state.value = 'recorded';
    };
    recorder.start(250);
    startedAt = Date.now();
    state.value = 'recording';
    tick = setInterval(() => (elapsedMs.value = Date.now() - startedAt), 200);
    limit = setTimeout(stop, maxSeconds * 1000);
  }

  function stop() {
    clearTimers();
    if (recorder?.state === 'recording') recorder.stop();
  }

  /** Throws away any recording (also cancels one in progress). */
  function reset() {
    discard = true;
    stop();
    stopTracks();
    clearResult();
    recorder = null;
    error.value = '';
    state.value = 'idle';
  }

  onBeforeUnmount(reset);

  return { state, error, elapsedMs, durationMs, blob, blobUrl, stream, supported, start, stop, reset };
}
