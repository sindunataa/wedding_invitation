<script setup lang="ts">
import {
  type ColorValue,
  cqw,
  resolveColor,
  resolveFont,
  type Theme,
  type WidgetElement,
} from '@wedding/design-schema';
import type { AssetUrlMap, PublicGuestDto, PublicWeddingInfo } from '@wedding/types';

/**
 * One widget of the invitation. Shared look (font, colours, base size) is prepared here as CSS
 * variables; each kind is its own component.
 */
const props = defineProps<{
  el: WidgetElement;
  theme: Theme;
  canvasWidth: number;
  wedding?: PublicWeddingInfo;
  assets: AssetUrlMap;
  /** false in thumbnails: no sound, no live map, no ticking clock. */
  interactive: boolean;
  /** Guest name from the personal link (prefills the wishes form). */
  guestName?: string;
  guestLink?: { token: string; guest: PublicGuestDto };
}>();

const u = (units: number) => cqw(units, props.canvasWidth);
const color = (value: ColorValue) => resolveColor(value, props.theme);

const vars = computed(() => {
  const s = props.el.style;
  return {
    '--w-font': `"${resolveFont(s.fontFamily, props.theme)}", serif`,
    '--w-heading': `"${props.theme.fonts.heading}", serif`,
    '--w-size': u(s.fontSize),
    '--w-color': color(s.color),
    '--w-accent': color(s.accent),
    '--w-surface': color(s.surface),
    '--w-muted': props.theme.colors.muted,
    '--w-on-accent': props.theme.colors.background,
  };
});
</script>

<template>
  <div class="inv-widget" :data-widget="el.widget.kind" :style="vars">
    <InvitationWidgetCountdown v-if="el.widget.kind === 'countdown'" :widget="el.widget" :wedding="wedding" :interactive="interactive" />
    <InvitationWidgetGallery
      v-else-if="el.widget.kind === 'gallery'"
      :widget="el.widget"
      :assets="assets"
      :u="u"
      :interactive="interactive"
    />
    <InvitationWidgetMap v-else-if="el.widget.kind === 'map'" :widget="el.widget" :wedding="wedding" :interactive="interactive" />
    <InvitationWidgetMusic v-else-if="el.widget.kind === 'music'" :widget="el.widget" :assets="assets" :interactive="interactive" />
    <InvitationWidgetGift v-else-if="el.widget.kind === 'gift'" :widget="el.widget" :interactive="interactive" />
    <InvitationWidgetStory v-else-if="el.widget.kind === 'story'" :widget="el.widget" />
    <InvitationWidgetWishes
      v-else-if="el.widget.kind === 'wishes'"
      :widget="el.widget"
      :slug="wedding?.slug"
      :guest-name="guestName"
      :closed="wedding?.archived ? 'archived' : wedding?.preview ? 'preview' : undefined"
      :interactive="interactive"
    />
    <InvitationWidgetStream v-else-if="el.widget.kind === 'stream'" :widget="el.widget" :wedding="wedding" :interactive="interactive" />
    <InvitationWidgetVideo v-else-if="el.widget.kind === 'video'" :widget="el.widget" :interactive="interactive" />
    <InvitationWidgetDresscode v-else-if="el.widget.kind === 'dresscode'" :widget="el.widget" :theme="theme" />
    <InvitationWidgetRsvp
      v-else-if="el.widget.kind === 'rsvp'"
      :widget="el.widget"
      :slug="wedding?.slug"
      :wedding="wedding"
      :guest-link="guestLink"
      :guest-name="guestName"
      :closed="wedding?.archived ? 'archived' : wedding?.preview ? 'preview' : undefined"
      :interactive="interactive"
    />
  </div>
</template>

<style>
.inv-widget {
  position: absolute;
  inset: 0;
  font-family: var(--w-font);
  font-size: var(--w-size);
  color: var(--w-color);
  line-height: 1.4;
}
.inv-widget button {
  font: inherit;
  cursor: pointer;
}
.inv-widget .w-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4em;
  border: 0;
  border-radius: 999px;
  padding: 0.45em 1.1em;
  background: var(--w-accent);
  color: var(--w-on-accent);
  font-size: 0.8em;
  font-weight: 600;
  text-decoration: none;
}
.inv-widget .w-card {
  background: var(--w-surface);
  border-radius: 0.6em;
  padding: 0.8em 1em;
}
.inv-widget .w-scroll {
  position: absolute;
  inset: 0;
  /* No overscroll-behavior: contain here. Chrome then holds the wheel even when the content fits,
     and the page stops scrolling under the pointer (in sideways mode the section never moves away). */
  overflow-y: auto;
}
</style>
