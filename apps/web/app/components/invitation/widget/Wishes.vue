<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import { WISH_LIMITS, type WishDto, type WishListResponse, type WishResponse } from '@wedding/types';

/**
 * Guest messages: write a wish, or record a voice note / a round front-camera video (like
 * WhatsApp's video notes), and read what others left.
 */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'wishes' }>;
  /** Missing in previews of unpublished designs and thumbnails. */
  slug?: string;
  /** From the personal invitation link (?to=). */
  guestName?: string;
  /** New wishes closed: archive after the active period (the wishes stay), or a shared preview. */
  closed?: 'archived' | 'preview';
  interactive: boolean;
}>();

const config = useRuntimeConfig();
const base = computed(() => (props.slug ? `${config.public.apiBase}/public/weddings/${encodeURIComponent(props.slug)}/wishes` : null));

// ------------------------------------------------------------ list
const wishes = ref<WishDto[]>([]);
const nextBefore = ref<string | null>(null);
const listError = ref('');
const loading = ref(false);

async function load(more = false) {
  if (!base.value) return;
  loading.value = true;
  listError.value = '';
  try {
    const res = await $fetch<WishListResponse>(base.value, { query: more && nextBefore.value ? { before: nextBefore.value } : {} });
    wishes.value = more ? [...wishes.value, ...res.wishes] : res.wishes;
    nextBefore.value = res.nextBefore;
  } catch (err) {
    listError.value =
      (err as { statusCode?: number })?.statusCode === 404
        ? 'Ucapan tamu tampil di sini setelah undangan dipublikasikan.'
        : 'Ucapan belum bisa dimuat.';
  } finally {
    loading.value = false;
  }
}
onMounted(() => {
  // A shared preview shows no guest messages (a draft has none; the couple's own stay private).
  if (props.interactive && props.closed !== 'preview') void load();
});

// ------------------------------------------------------------ form
type Mode = 'text' | 'audio' | 'video';
const modes = computed(() => [
  { id: 'text' as const, label: '✎ Tulis' },
  ...(props.widget.allowAudio ? [{ id: 'audio' as const, label: '🎙 Suara' }] : []),
  ...(props.widget.allowVideo ? [{ id: 'video' as const, label: '◉ Video' }] : []),
]);
const mode = ref<Mode>('text');
const name = ref(props.guestName && props.guestName !== 'Bapak/Ibu/Saudara/i' ? props.guestName.slice(0, WISH_LIMITS.nameMax) : '');
const message = ref('');
const honeypot = ref('');
const sending = ref(false);
const progress = ref(0);
const sendError = ref('');
const sent = ref(false);

const recorder = useRecorder();
const maxSeconds = computed(() => (mode.value === 'video' ? props.widget.maxVideoSeconds : props.widget.maxAudioSeconds));
const liveVideo = ref<HTMLVideoElement | null>(null);
watch([recorder.stream, liveVideo], ([stream, el]) => {
  if (el) el.srcObject = stream;
});
watch(mode, () => recorder.reset());

const seconds = (ms: number) => `0:${String(Math.min(99, Math.floor(ms / 1000))).padStart(2, '0')}`;
const canSend = computed(
  () =>
    !sending.value &&
    name.value.trim().length > 0 &&
    (mode.value === 'text' ? message.value.trim().length > 0 : recorder.state.value === 'recorded'),
);

function send() {
  if (!base.value || !canSend.value) return;
  const form = new FormData();
  form.append('guestName', name.value.trim());
  form.append('message', message.value.trim());
  form.append('website', honeypot.value);
  if (mode.value !== 'text' && recorder.blob.value) {
    form.append('mediaKind', mode.value);
    form.append('durationMs', String(recorder.durationMs.value));
    form.append('file', recorder.blob.value, `ucapan.${recordingExtension(recorder.blob.value.type)}`);
  } else {
    form.append('mediaKind', 'none');
  }

  // XMLHttpRequest (not fetch) to show upload progress for videos.
  sending.value = true;
  progress.value = 0;
  sendError.value = '';
  const xhr = new XMLHttpRequest();
  xhr.open('POST', base.value);
  xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) progress.value = Math.round((e.loaded / e.total) * 100);
  };
  xhr.onload = () => {
    sending.value = false;
    let body: (WishResponse & { message?: string | string[] }) | null = null;
    try {
      body = JSON.parse(xhr.responseText);
    } catch {
      body = null;
    }
    if (xhr.status === 201 && body?.wish) {
      wishes.value = [body.wish, ...wishes.value];
      message.value = '';
      recorder.reset();
      sent.value = true;
      setTimeout(() => (sent.value = false), 4000);
    } else if (xhr.status === 404) {
      sendError.value = 'Ucapan bisa dikirim setelah undangan dipublikasikan.';
    } else if (xhr.status === 429) {
      sendError.value = 'Terlalu sering mengirim. Coba lagi beberapa menit lagi.';
    } else {
      const msg = body?.message;
      sendError.value = (Array.isArray(msg) ? msg[0] : msg) ?? 'Ucapan gagal dikirim. Coba lagi.';
    }
  };
  xhr.onerror = () => {
    sending.value = false;
    sendError.value = 'Koneksi terputus. Coba lagi.';
  };
  xhr.send(form);
}

// ------------------------------------------------------------ playback
const rtf = typeof Intl !== 'undefined' ? new Intl.RelativeTimeFormat('id', { numeric: 'auto' }) : null;
function timeAgo(iso: string): string {
  const diff = (Date.parse(iso) - Date.now()) / 1000;
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(diff) >= size) return rtf?.format(Math.round(diff / size), unit) ?? '';
  }
  return 'baru saja';
}
function toggleVideo(event: Event) {
  const video = event.currentTarget as HTMLVideoElement;
  if (video.paused) void video.play();
  else video.pause();
}
</script>

<template>
  <div class="w-scroll w-wishes">
    <!-- Form -->
    <div class="w-card w-wishes__form">
      <template v-if="!interactive">
        <p class="w-wishes__muted">Tamu bisa menulis ucapan, mengirim pesan suara, atau video singkat di sini.</p>
      </template>
      <template v-else-if="!slug">
        <p class="w-wishes__muted">Ucapan bisa dikirim setelah undangan dipublikasikan.</p>
      </template>
      <template v-else-if="closed === 'archived'">
        <p class="w-wishes__muted">Undangan ini sudah menjadi arsip kenangan. Terima kasih untuk semua doa dan ucapannya.</p>
      </template>
      <template v-else-if="closed === 'preview'">
        <p class="w-wishes__muted">Di undangan asli, tamu menulis ucapan dan doa di sini.</p>
      </template>
      <template v-else>
        <div class="w-wishes__tabs" role="tablist" aria-label="Jenis ucapan">
          <button
            v-for="m in modes"
            :key="m.id"
            type="button"
            role="tab"
            :aria-selected="mode === m.id"
            :class="{ 'is-active': mode === m.id }"
            @click="mode = m.id"
          >
            {{ m.label }}
          </button>
        </div>
        <input v-model="name" class="w-wishes__input" :maxlength="WISH_LIMITS.nameMax" placeholder="Nama kamu" aria-label="Nama" autocomplete="name" />
        <!-- Honeypot for bots: hidden from people and screen readers. -->
        <input v-model="honeypot" class="w-wishes__hp" tabindex="-1" autocomplete="off" aria-hidden="true" name="website" />

        <!-- Recorder -->
        <div v-if="mode !== 'text'" class="w-wishes__rec">
          <p v-if="!recorder.supported.value" class="w-wishes__muted">Browser ini belum bisa merekam.</p>
          <template v-else>
            <div v-if="mode === 'video'" class="w-wishes__bubble" :class="{ 'is-recording': recorder.state.value === 'recording' }">
              <video v-if="recorder.state.value === 'recorded' && recorder.blobUrl.value" :src="recorder.blobUrl.value" playsinline controls />
              <video v-else ref="liveVideo" class="is-live" autoplay muted playsinline />
            </div>
            <audio v-else-if="recorder.state.value === 'recorded' && recorder.blobUrl.value" :src="recorder.blobUrl.value" controls class="w-wishes__audio" />

            <p v-if="recorder.state.value === 'recording'" class="w-wishes__timer" aria-live="polite">
              ● {{ seconds(recorder.elapsedMs.value) }} / {{ seconds(maxSeconds * 1000) }}
            </p>
            <p v-if="recorder.error.value" class="w-wishes__error">{{ recorder.error.value }}</p>

            <div class="w-wishes__actions">
              <button v-if="recorder.state.value === 'idle' || recorder.state.value === 'error'" type="button" class="w-button" @click="recorder.start(mode as 'audio' | 'video', maxSeconds)">
                {{ mode === 'video' ? '◉ Mulai rekam video' : '🎙 Mulai rekam' }}
              </button>
              <button v-else-if="recorder.state.value === 'requesting'" type="button" class="w-button" disabled>Meminta izin…</button>
              <button v-else-if="recorder.state.value === 'recording'" type="button" class="w-button" @click="recorder.stop()">■ Selesai</button>
              <button v-else type="button" class="w-wishes__link" @click="recorder.reset()">↺ Rekam ulang</button>
            </div>
            <p class="w-wishes__muted">Maksimal {{ maxSeconds }} detik.</p>
          </template>
        </div>

        <textarea
          v-model="message"
          class="w-wishes__input"
          rows="3"
          :maxlength="WISH_LIMITS.messageMax"
          :placeholder="mode === 'text' ? 'Tulis ucapan dan doa…' : 'Pesan singkat (opsional)'"
          aria-label="Ucapan"
        />
        <p v-if="sendError" class="w-wishes__error">{{ sendError }}</p>
        <p v-if="sent" class="w-wishes__ok">Terima kasih! Ucapanmu sudah terkirim.</p>
        <button type="button" class="w-button w-wishes__send" :disabled="!canSend" @click="send">
          {{ sending ? (progress > 0 && progress < 100 ? `Mengirim ${progress}%…` : 'Mengirim…') : 'Kirim ucapan' }}
        </button>
      </template>
    </div>

    <!-- List -->
    <p v-if="listError" class="w-wishes__error">{{ listError }}</p>
    <ul class="w-wishes__list">
      <li v-for="wish in wishes" :key="wish.id" class="w-card w-wishes__item">
        <div v-if="wish.media?.kind === 'video'" class="w-wishes__bubble is-small">
          <video :src="wish.media.url" playsinline preload="metadata" :aria-label="`Video dari ${wish.guestName}`" @click="toggleVideo" />
        </div>
        <div class="w-wishes__body">
          <p class="w-wishes__name">
            {{ wish.guestName }} <span class="w-wishes__time">· {{ timeAgo(wish.createdAt) }}</span>
          </p>
          <p v-if="wish.message" class="w-wishes__text">{{ wish.message }}</p>
          <audio v-if="wish.media?.kind === 'audio'" :src="wish.media.url" controls preload="none" class="w-wishes__audio" />
        </div>
      </li>
    </ul>
    <button v-if="nextBefore" type="button" class="w-wishes__link" :disabled="loading" @click="load(true)">
      {{ loading ? 'Memuat…' : 'Lihat ucapan lainnya' }}
    </button>
  </div>
</template>

<style>
.w-wishes {
  display: flex;
  flex-direction: column;
  gap: 0.6em;
}
.w-wishes p {
  margin: 0;
}
.w-wishes__form {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
}
.w-wishes__tabs {
  display: flex;
  gap: 0.3em;
}
.w-wishes__tabs button {
  flex: 1;
  border: 1px solid var(--w-accent);
  border-radius: 999px;
  padding: 0.3em 0.4em;
  background: transparent;
  color: var(--w-accent);
  font-size: 0.75em;
}
.w-wishes__tabs button.is-active {
  background: var(--w-accent);
  color: var(--w-on-accent);
}
.w-wishes__input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--w-color) 25%, transparent);
  border-radius: 0.5em;
  padding: 0.45em 0.6em;
  background: transparent;
  color: var(--w-color);
  font: inherit;
  font-size: 0.85em;
}
.w-wishes__hp {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  opacity: 0;
}
.w-wishes__rec {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4em;
}
.w-wishes__bubble {
  width: 60%;
  aspect-ratio: 1;
  border-radius: 999px;
  overflow: hidden;
  background: #000;
  box-shadow: 0 0 0 0.2em var(--w-accent);
}
.w-wishes__bubble.is-recording {
  box-shadow: 0 0 0 0.25em #e53935;
}
.w-wishes__bubble.is-small {
  flex: 0 0 34%;
  width: 34%;
  cursor: pointer;
}
.w-wishes__bubble video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.w-wishes__bubble video.is-live {
  transform: scaleX(-1);
}
.w-wishes__audio {
  width: 100%;
  height: 2.2em;
}
.w-wishes__timer {
  color: #e53935;
  font-variant-numeric: tabular-nums;
}
.w-wishes__actions {
  display: flex;
  gap: 0.5em;
}
.w-wishes__send {
  align-self: stretch;
}
.w-wishes__send:disabled,
.w-wishes__actions button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.w-wishes__link {
  border: 0;
  background: none;
  color: var(--w-accent);
  font-size: 0.8em;
  text-decoration: underline;
}
.w-wishes__list {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  margin: 0;
  padding: 0;
  list-style: none;
}
.w-wishes__item {
  display: flex;
  gap: 0.7em;
  align-items: flex-start;
}
.w-wishes__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3em;
}
.w-wishes__name {
  font-weight: 700;
  font-size: 0.85em;
}
.w-wishes__time,
.w-wishes__muted {
  color: var(--w-muted);
  font-weight: 400;
  font-size: 0.75em;
}
.w-wishes__text {
  font-size: 0.85em;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.w-wishes__error {
  color: #c62828;
  font-size: 0.8em;
}
.w-wishes__ok {
  color: #2e7d32;
  font-size: 0.8em;
}
</style>
