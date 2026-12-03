import type { WidgetKind } from '@wedding/design-schema';
import { EVENT_KIND_LABELS, EVENT_KINDS, eventPlaceholderKey, type PublicWeddingInfo } from '@wedding/types';

export const WIDGET_LABELS: Record<WidgetKind, string> = {
  countdown: 'Hitung mundur',
  gallery: 'Galeri foto',
  map: 'Peta lokasi',
  music: 'Musik latar',
  gift: 'Amplop digital',
  story: 'Cerita kami',
  wishes: 'Ucapan & doa',
  rsvp: 'Konfirmasi kehadiran',
  stream: 'Siaran langsung',
  video: 'Video',
  dresscode: 'Dress code',
};

export const WIDGET_ICONS: Record<WidgetKind, string> = {
  countdown: '⏳',
  gallery: '▦',
  map: '⌖',
  music: '♪',
  gift: '✉',
  story: '❦',
  wishes: '✎',
  rsvp: '✓',
  stream: '◉',
  video: '▶',
  dresscode: '◐',
};

/** Event choices for widgets, keyed like placeholders ("akad", "ngunduh_mantu"). */
export const WIDGET_EVENT_OPTIONS = EVENT_KINDS.map((kind) => ({
  value: eventPlaceholderKey(kind),
  label: EVENT_KIND_LABELS[kind],
}));

/** The wedding event a widget points at (first event of that kind). */
export function findWidgetEvent(wedding: PublicWeddingInfo | undefined, key: string) {
  return wedding?.events.find((e) => eventPlaceholderKey(e.kind) === key);
}
