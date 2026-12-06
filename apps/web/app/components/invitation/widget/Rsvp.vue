<script setup lang="ts">
import type { Widget } from '@wedding/design-schema';
import {
  type PublicGuestDto,
  type PublicWeddingInfo,
  RSVP_LABELS,
  type RsvpDto,
  type RsvpResponse,
  type RsvpStatus,
  whatsappUrl,
} from '@wedding/types';

/**
 * RSVP form for the guest behind a personal link (?g=<token>). When the couple set a WhatsApp
 * number, guests on the general link confirm with a prefilled WhatsApp message instead, and guests
 * with a personal link can send one too after saving.
 */
const props = defineProps<{
  widget: Extract<Widget, { kind: 'rsvp' }>;
  slug?: string;
  wedding?: PublicWeddingInfo;
  guestLink?: { token: string; guest: PublicGuestDto };
  /** Name from ?to= on the general link. */
  guestName?: string;
  /** Answers closed: archive after the active period, or a shared preview. */
  closed?: 'archived' | 'preview';
  interactive: boolean;
}>();

const config = useRuntimeConfig();
const saved = ref<RsvpDto | null>(props.guestLink?.guest.rsvp ?? null);
const editing = ref(!saved.value);
const status = ref<RsvpStatus | null>(saved.value?.status ?? null);
const pax = ref(saved.value?.status === 'attending' ? saved.value.pax : 1);
const note = ref(saved.value?.note ?? '');
const sending = ref(false);
const error = ref('');

const maxPax = computed(() => props.guestLink?.guest.maxPax ?? (props.guestLink ? 1 : 10));
const name = ref(props.guestName && props.guestName !== 'Bapak/Ibu/Saudara/i' ? props.guestName.slice(0, 80) : '');

/** Prefilled WhatsApp confirmation, or null without a usable number. */
function whatsappLink(guest: string, s: RsvpStatus | null, people: number, message: string): string | null {
  if (!s || !guest.trim()) return null;
  const couple = props.wedding ? ` ${props.wedding.couple.groom.nickname} & ${props.wedding.couple.bride.nickname}` : '';
  const count = s === 'attending' && props.widget.askPax ? ` (${people} orang)` : '';
  const text = `Halo, saya ${guest.trim()}.\nKonfirmasi kehadiran di pernikahan${couple}: ${RSVP_LABELS[s]}${count}.${message.trim() ? `\nPesan: ${message.trim()}` : ''}`;
  return whatsappUrl(props.widget.whatsapp, text);
}
const hasWhatsapp = computed(() => whatsappUrl(props.widget.whatsapp, '') !== null);
const draftLink = computed(() => whatsappLink(name.value, status.value, pax.value, note.value));
const savedLink = computed(() =>
  saved.value && props.guestLink ? whatsappLink(props.guestLink.guest.name, saved.value.status, saved.value.pax, saved.value.note ?? '') : null,
);
const options = computed(() =>
  (['attending', 'not_attending', ...(props.widget.allowMaybe ? ['maybe'] : [])] as RsvpStatus[]).map((s) => ({
    value: s,
    label: RSVP_LABELS[s],
  })),
);

async function submit() {
  if (!props.slug || !props.guestLink || !status.value) return;
  sending.value = true;
  error.value = '';
  try {
    const res = await $fetch<RsvpResponse>(
      `${config.public.apiBase}/public/weddings/${encodeURIComponent(props.slug)}/guests/${props.guestLink.token}/rsvp`,
      { method: 'PUT', body: { status: status.value, pax: pax.value, note: note.value } },
    );
    saved.value = res.rsvp;
    editing.value = false;
  } catch (err) {
    const body = (err as { data?: { message?: string | string[] } })?.data;
    error.value = (Array.isArray(body?.message) ? body.message[0] : body?.message) ?? 'Konfirmasi gagal dikirim. Coba lagi.';
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="w-scroll w-rsvp">
    <div class="w-card w-rsvp__card">
      <template v-if="!interactive">
        <p class="w-rsvp__title">Konfirmasi kehadiran</p>
        <p class="w-rsvp__muted">
          Tamu memilih Hadir / Tidak hadir lewat link pribadinya<template v-if="hasWhatsapp">, atau lewat WhatsApp dari link umum</template>.
        </p>
      </template>
      <template v-else-if="closed">
        <p class="w-rsvp__title">Konfirmasi kehadiran</p>
        <p class="w-rsvp__muted">
          {{
            closed === 'archived'
              ? 'Acara sudah berlangsung. Konfirmasi kehadiran sudah ditutup.'
              : 'Di undangan asli, tamu mengonfirmasi kehadiran di sini.'
          }}
        </p>
      </template>
      <template v-else-if="!guestLink && hasWhatsapp">
        <p class="w-rsvp__title">Konfirmasi kehadiran</p>
        <input v-model="name" class="w-rsvp__input" maxlength="80" placeholder="Nama Anda" aria-label="Nama" />
        <div class="w-rsvp__options" role="radiogroup" aria-label="Kehadiran">
          <button
            v-for="o in options"
            :key="o.value"
            type="button"
            role="radio"
            :aria-checked="status === o.value"
            :class="{ 'is-active': status === o.value }"
            @click="status = o.value"
          >
            {{ o.label }}
          </button>
        </div>
        <div v-if="status === 'attending' && widget.askPax" class="w-rsvp__pax">
          <span>Jumlah yang hadir</span>
          <div class="w-rsvp__stepper">
            <button type="button" aria-label="Kurangi" :disabled="pax <= 1" @click="pax--">−</button>
            <output aria-live="polite">{{ pax }}</output>
            <button type="button" aria-label="Tambah" :disabled="pax >= maxPax" @click="pax++">+</button>
          </div>
        </div>
        <textarea v-model="note" class="w-rsvp__input" rows="2" maxlength="300" placeholder="Pesan (opsional)" aria-label="Pesan" />
        <a
          class="w-button w-rsvp__wa"
          :class="{ 'is-disabled': !draftLink }"
          :href="draftLink ?? undefined"
          :aria-disabled="!draftLink"
          target="_blank"
          rel="noopener"
        >
          Konfirmasi via WhatsApp
        </a>
        <p v-if="!draftLink" class="w-rsvp__muted">Isi nama dan pilih kehadiran dulu.</p>
      </template>
      <template v-else-if="!guestLink">
        <p class="w-rsvp__title">Konfirmasi kehadiran</p>
        <p class="w-rsvp__muted">Silakan konfirmasi lewat link pribadi yang dikirim kedua mempelai kepada Anda.</p>
      </template>
      <template v-else-if="saved && !editing">
        <p class="w-rsvp__title">Terima kasih, {{ guestLink.guest.name }}!</p>
        <p>
          Konfirmasi Anda: <strong>{{ RSVP_LABELS[saved.status] }}</strong>
          <template v-if="saved.status === 'attending' && widget.askPax"> · {{ saved.pax }} orang</template>
        </p>
        <p v-if="saved.note" class="w-rsvp__muted">“{{ saved.note }}”</p>
        <a v-if="savedLink" class="w-button w-rsvp__wa" :href="savedLink" target="_blank" rel="noopener">Kabari juga lewat WhatsApp</a>
        <button type="button" class="w-rsvp__link" @click="editing = true">Ubah konfirmasi</button>
      </template>
      <template v-else>
        <p class="w-rsvp__title">Apakah {{ guestLink.guest.name }} akan hadir?</p>
        <div class="w-rsvp__options" role="radiogroup" aria-label="Kehadiran">
          <button
            v-for="o in options"
            :key="o.value"
            type="button"
            role="radio"
            :aria-checked="status === o.value"
            :class="{ 'is-active': status === o.value }"
            @click="status = o.value"
          >
            {{ o.label }}
          </button>
        </div>
        <div v-if="status === 'attending' && widget.askPax && maxPax > 1" class="w-rsvp__pax">
          <span>Jumlah yang hadir</span>
          <div class="w-rsvp__stepper">
            <button type="button" aria-label="Kurangi" :disabled="pax <= 1" @click="pax--">−</button>
            <output aria-live="polite">{{ pax }}</output>
            <button type="button" aria-label="Tambah" :disabled="pax >= maxPax" @click="pax++">+</button>
          </div>
          <span class="w-rsvp__muted">maks. {{ maxPax }}</span>
        </div>
        <textarea v-model="note" class="w-rsvp__input" rows="2" maxlength="300" placeholder="Catatan (opsional)" aria-label="Catatan" />
        <p v-if="error" class="w-rsvp__error">{{ error }}</p>
        <button type="button" class="w-button" :disabled="!status || sending" @click="submit">
          {{ sending ? 'Mengirim…' : 'Kirim konfirmasi' }}
        </button>
      </template>
    </div>
  </div>
</template>

<style>
.w-rsvp__card {
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  text-align: center;
}
.w-rsvp p {
  margin: 0;
}
.w-rsvp__title {
  font-family: var(--w-heading);
  font-size: 1.2em;
  font-weight: 700;
  color: var(--w-accent);
}
.w-rsvp__muted {
  color: var(--w-muted);
  font-size: 0.85em;
}
.w-rsvp__options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em;
  justify-content: center;
}
.w-rsvp__options button {
  flex: 1 1 30%;
  border: 1px solid var(--w-accent);
  border-radius: 999px;
  padding: 0.45em 0.6em;
  background: transparent;
  color: var(--w-accent);
  font-size: 0.85em;
}
.w-rsvp__options button.is-active {
  background: var(--w-accent);
  color: var(--w-on-accent);
}
.w-rsvp__pax {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  font-size: 0.9em;
}
.w-rsvp__stepper {
  display: flex;
  align-items: center;
  gap: 0.5em;
}
.w-rsvp__stepper button {
  width: 1.8em;
  height: 1.8em;
  border: 1px solid var(--w-accent);
  border-radius: 999px;
  background: transparent;
  color: var(--w-accent);
}
.w-rsvp__stepper button:disabled,
.w-rsvp .w-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.w-rsvp__stepper output {
  min-width: 1.5em;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.w-rsvp__input {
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
.w-rsvp__link {
  border: 0;
  background: none;
  color: var(--w-accent);
  font-size: 0.85em;
  text-decoration: underline;
}
.w-rsvp__wa.is-disabled {
  opacity: 0.4;
  pointer-events: none;
}
.w-rsvp__error {
  color: #c62828;
  font-size: 0.85em;
}
</style>
