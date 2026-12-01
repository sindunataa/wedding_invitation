<script setup lang="ts">
import type { PublicWeddingResponse } from '@wedding/types';

/** The public invitation: example.com/<slug>?to=<guest name>. */
const route = useRoute();
const api = useApi();
const slug = String(route.params.slug);

const { data: wedding } = await useAsyncData(`public-wedding:${slug}`, () =>
  api<PublicWeddingResponse>(`/public/weddings/${encodeURIComponent(slug)}`).then((r) => r.wedding),
);
if (!wedding.value) {
  throw createError({ statusCode: 404, statusMessage: 'Undangan tidak ditemukan', fatal: true });
}

/** Personal links carry the guest's name; guest tokens replace this in the RSVP phase. */
const guestName = computed(() => {
  const to = route.query.to;
  return typeof to === 'string' ? to.trim().slice(0, 60) : '';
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
  />
</template>
