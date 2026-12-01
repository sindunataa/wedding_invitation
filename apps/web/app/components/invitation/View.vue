<script setup lang="ts">
import { type DesignDocument, googleFontHref, usedFontFamilies } from '@wedding/design-schema';
import { type AssetUrlMap, buildPlaceholderData, type PublicGuestDto, type PublicWeddingInfo } from '@wedding/types';

/**
 * The invitation as guests see it: a phone-width column (centred on wide screens) with the
 * rendered design, or the plain layout when there is no design yet. Shared by /{slug} and the
 * owner's preview.
 */
const props = defineProps<{
  wedding: PublicWeddingInfo;
  design: DesignDocument | null;
  /** From the invitation link (?to=...); a polite default otherwise. */
  guestName?: string;
  /** URLs of the uploaded images the design uses. */
  assets?: AssetUrlMap;
  /** The guest behind a personal link (?g=), for RSVP. */
  guestLink?: { token: string; guest: PublicGuestDto } | null;
}>();

const data = computed(() => buildPlaceholderData(props.wedding, props.guestName || 'Bapak/Ibu/Saudara/i'));

// One stylesheet per family: a family Google rejects then cannot take the others down with it.
const fontLinks = computed(() => (props.design ? usedFontFamilies(props.design).map(googleFontHref) : []));
useHead(() => ({
  link: fontLinks.value.length
    ? [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        ...fontLinks.value.map((href) => ({ rel: 'stylesheet' as const, href })),
      ]
    : [],
}));

/**
 * Pre-paint guard for entrance animations: mark <html> before the first paint so animated elements
 * stay hidden until GSAP has set their starting state (Renderer adds .inv-ready). A timeout lifts
 * the guard even if GSAP never loads; reduced-motion visitors are never guarded.
 */
const GUARD = `(function(){try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;var d=document.documentElement;d.classList.add('inv-js');setTimeout(function(){d.classList.add('inv-ready')},4000)}catch(e){}})();`;
useHead(() => ({
  script: props.design ? [{ key: 'inv-guard', innerHTML: GUARD, tagPosition: 'head' as const }] : [],
}));

/** Behind the column on wide screens: the theme's secondary colour, or the app's brand tone. */
const backdrop = computed(() => props.design?.theme.colors.secondary ?? '#f3ece0');
</script>

<template>
  <main class="min-h-screen" :style="{ backgroundColor: backdrop }">
    <div class="mx-auto w-full max-w-[480px] shadow-xl">
      <InvitationRenderer
        v-if="design"
        :document="design"
        :data="data"
        :assets="assets ?? {}"
        :wedding="wedding"
        :guest-link="guestLink ?? undefined"
      />
      <InvitationSimplePage v-else :wedding="wedding" />
    </div>
  </main>
</template>
