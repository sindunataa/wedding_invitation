<script setup lang="ts">
import type { PublicGuestResponse, PublicWeddingResponse } from '@wedding/types';

/** The public invitation: example.com/<slug>?to=<guest name>. */
const route = useRoute();
const api = useApi();
const slug = String(route.params.slug);

const { data: wedding, error } = await useAsyncData(`public-wedding:${slug}`, () =>
  api<PublicWeddingResponse>(`/public/weddings/${encodeURIComponent(slug)}`).then((r) => r.wedding),
);
if (!wedding.value) {
  // 410: paid period over without Simpan Selamanya.
  const ended = apiStatus(error.value) === 410;
  throw createError({
    statusCode: ended ? 410 : 404,
    statusMessage: ended ? 'Undangan sudah berakhir' : 'Undangan tidak ditemukan',
    fatal: true,
  });
}

/**
 * Personal link: ?g=<token> (from the couple's guest list) names the guest and unlocks RSVP.
 * ?to=<name> still works for links typed by hand, but proves nothing.
 */
const token = typeof route.query.g === 'string' && /^[0-9A-Za-z]{10}$/.test(route.query.g) ? route.query.g : null;
const { data: guest } = await useAsyncData(`public-guest:${slug}:${token ?? '-'}`, () =>
  token
    ? api<PublicGuestResponse>(`/public/weddings/${encodeURIComponent(slug)}/guests/${token}`)
        .then((r) => r.guest)
        .catch(() => null)
    : Promise.resolve(null),
);
const guestLink = computed(() => (token && guest.value ? { token, guest: guest.value } : null));
const guestName = computed(() => {
  if (guest.value) return guest.value.name;
  const to = route.query.to;
  return typeof to === 'string' ? to.trim().slice(0, 60) : '';
});

// Count the visit from the browser only: chat apps' link previews do not run scripts.
onMounted(() => {
  if (guestLink.value) {
    void api(`/public/weddings/${encodeURIComponent(slug)}/guests/${token}/open`, { method: 'POST' }).catch(() => undefined);
  }
});

const { groom, bride } = wedding.value.couple;
useSeoMeta({
  title: `${groom.nickname} & ${bride.nickname}`,
  description: `Undangan pernikahan ${groom.fullName ?? groom.nickname} & ${bride.fullName ?? bride.nickname}`,
  ogTitle: `Undangan Pernikahan ${groom.nickname} & ${bride.nickname}`,
  ogType: 'website',
  // The first uploaded photo the design shows makes a nicer link preview in chat apps.
  ogImage: Object.values(wedding.value.assets)[0]?.url,
});
</script>

<template>
  <InvitationView
    v-if="wedding"
    :wedding="wedding"
    :design="wedding.design"
    :assets="wedding.assets"
    :guest-name="guestName"
    :guest-link="guestLink"
  />
</template>
