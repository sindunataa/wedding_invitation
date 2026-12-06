<script setup lang="ts">
import type { PublicWeddingResponse } from '@wedding/types';

/**
 * Shared preview of an invitation (link made by the couple, valid for a week): the design as
 * guests will see it, watermarked, with RSVP and wishes closed, so it cannot stand in for the
 * real (paid) invitation.
 */
const route = useRoute();
const api = useApi();
const token = String(route.params.token);

const { data: wedding } = await useAsyncData(`preview-link:${token}`, () =>
  api<PublicWeddingResponse>(`/public/previews/${encodeURIComponent(token)}`).then((r) => r.wedding),
);
if (!wedding.value) {
  throw createError({ statusCode: 404, statusMessage: 'Link pratinjau tidak berlaku', fatal: true });
}

const guestName = computed(() => (typeof route.query.to === 'string' ? route.query.to.trim().slice(0, 60) : ''));
const { groom, bride } = wedding.value.couple;
useHead({
  title: `Pratinjau · ${groom.nickname} & ${bride.nickname}`,
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
});
</script>

<template>
  <div v-if="wedding">
    <InvitationView :wedding="wedding" :design="wedding.design" :assets="wedding.assets" :guest-name="guestName" />
    <!-- Bottom centre: the design's own buttons sit in the top and bottom corners. -->
    <p
      class="fixed bottom-4 left-1/2 z-30 max-w-[60vw] -translate-x-1/2 rounded-full bg-brand-900/90 px-4 py-2 text-center text-xs text-white shadow-lg"
    >
      Pratinjau · belum aktif
    </p>
    <div class="preview-watermark" aria-hidden="true">
      <span v-for="n in 24" :key="n">PRATINJAU</span>
    </div>
  </div>
</template>

<style scoped>
/* Repeated diagonal text over the whole page; clicks go through to the invitation. */
.preview-watermark {
  position: fixed;
  inset: -50%;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 5rem 4rem;
  pointer-events: none;
  transform: rotate(-30deg);
  user-select: none;
}
.preview-watermark span {
  font: 700 2.5rem/1 ui-sans-serif, system-ui, sans-serif;
  letter-spacing: 0.3em;
  color: rgb(0 0 0 / 0.07);
  text-shadow: 0 0 1px rgb(255 255 255 / 0.25);
}
</style>
