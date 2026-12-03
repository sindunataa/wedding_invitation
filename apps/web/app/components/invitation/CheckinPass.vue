<script setup lang="ts">
import type { Theme } from '@wedding/design-schema';
import type { PublicGuestDto } from '@wedding/types';

/**
 * The guest's QR for the wedding day: a small floating button on the personal invitation that
 * opens a card to show the usher (or save to the phone).
 */
const props = defineProps<{ guest: PublicGuestDto; theme: Theme | null; couple: string }>();

const open = ref(false);
const origin = useRequestURL().origin;
const qrText = computed(() => checkinPassUrl(origin, props.guest.checkinCode));
const code = computed(() => props.guest.checkinCode.replace(/(.{4})(?=.)/g, '$1 '));
const colors = computed(() => ({
  bg: props.theme?.colors.surface ?? '#ffffff',
  text: props.theme?.colors.text ?? '#2b2b2b',
  accent: props.theme?.colors.primary ?? '#6b4f3a',
  onAccent: props.theme?.colors.background ?? '#ffffff',
  heading: props.theme ? `"${props.theme.fonts.heading}", serif` : 'serif',
}));

function close() {
  open.value = false;
}
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
watch(open, (v) => (v ? window.addEventListener('keydown', onKey) : window.removeEventListener('keydown', onKey)));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <button
    type="button"
    class="checkin-fab"
    :style="{ background: colors.accent, color: colors.onAccent, fontFamily: colors.heading }"
    aria-haspopup="dialog"
    @click="open = true"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM16 16h2v2h-2z" fill="none" stroke="currentColor" stroke-width="1.6" />
    </svg>
    QR Hadir
  </button>

  <Teleport to="body">
    <div v-if="open" class="checkin-backdrop" @click.self="close">
      <div class="checkin-card" role="dialog" aria-modal="true" aria-labelledby="checkin-title" :style="{ background: colors.bg, color: colors.text }">
        <p class="checkin-small">Kartu hadir · {{ couple }}</p>
        <h2 id="checkin-title" class="checkin-name" :style="{ fontFamily: colors.heading, color: colors.accent }">{{ guest.name }}</h2>
        <p v-if="guest.groupName" class="checkin-small">{{ guest.groupName }}</p>
        <div class="checkin-qr">
          <CheckinQr :text="qrText" :label="`QR hadir untuk ${guest.name}`" />
        </div>
        <p class="checkin-code">{{ code }}</p>
        <p class="checkin-help">
          Tunjukkan QR ini kepada penerima tamu di lokasi acara<template v-if="guest.maxPax > 1"> (untuk {{ guest.maxPax }} orang)</template>.
        </p>
        <div class="checkin-actions">
          <button type="button" :style="{ background: colors.accent, color: colors.onAccent }" @click="downloadCheckinQr(qrText, `QR hadir ${guest.name}`)">
            Simpan QR
          </button>
          <button type="button" class="is-ghost" :style="{ color: colors.text }" @click="close">Tutup</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style>
.checkin-fab {
  position: fixed;
  left: max(16px, calc(50vw - 240px + 16px));
  bottom: 20px;
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
  border: 0;
  border-radius: 999px;
  padding: 0.7em 1.1em;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.04em;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.22);
  cursor: pointer;
}
/* In the split desktop layout the invitation column sits on the right. */
@media (min-width: 960px) {
  .inv-split .checkin-fab {
    left: max(16px, calc(100vw - 480px + 16px));
  }
}
.checkin-fab svg {
  width: 1.3em;
  height: 1.3em;
}
.checkin-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgb(0 0 0 / 0.55);
}
.checkin-card {
  width: min(100%, 360px);
  border-radius: 20px;
  padding: 24px 22px 20px;
  text-align: center;
  box-shadow: 0 20px 60px rgb(0 0 0 / 0.35);
}
.checkin-small {
  margin: 0;
  font-size: 13px;
  opacity: 0.75;
}
.checkin-name {
  margin: 6px 0 2px;
  font-size: 26px;
  line-height: 1.2;
}
.checkin-qr {
  margin: 16px auto 8px;
  width: min(100%, 260px);
  padding: 10px;
  border-radius: 14px;
  background: #fff;
}
.checkin-code {
  margin: 0;
  font-family: ui-monospace, monospace;
  font-size: 15px;
  letter-spacing: 0.12em;
}
.checkin-help {
  margin: 10px 0 16px;
  font-size: 14px;
  line-height: 1.45;
}
.checkin-actions {
  display: flex;
  gap: 8px;
  justify-content: center;
}
.checkin-actions button {
  border: 0;
  border-radius: 999px;
  padding: 0.65em 1.3em;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.checkin-actions .is-ghost {
  background: transparent;
  text-decoration: underline;
}
</style>
