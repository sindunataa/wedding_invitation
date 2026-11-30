<script setup lang="ts">
import { type DesignDocument, usedFontFamilies } from '@wedding/design-schema';
import { buildPlaceholderData, type PublicWeddingInfo } from '@wedding/types';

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
}>();

const data = computed(() => buildPlaceholderData(props.wedding, props.guestName || 'Bapak/Ibu/Saudara/i'));

const fontsHref = computed(() => (props.design ? googleFontsHref(usedFontFamilies(props.design)) : null));
useHead(() => ({
  link: fontsHref.value
    ? [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: fontsHref.value },
      ]
    : [],
}));

/** Behind the column on wide screens: the theme's secondary colour, or the app's brand tone. */
const backdrop = computed(() => props.design?.theme.colors.secondary ?? '#f3ece0');
</script>

<template>
  <main class="min-h-screen" :style="{ backgroundColor: backdrop }">
    <div class="mx-auto w-full max-w-[480px] shadow-xl">
      <InvitationRenderer v-if="design" :document="design" :data="data" />
      <InvitationSimplePage v-else :wedding="wedding" />
    </div>
  </main>
</template>
