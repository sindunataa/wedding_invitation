/**
 * Links the couple pastes into widgets: a YouTube/Vimeo video to embed, or a live stream to open.
 * Parsed with plain string matching (this package has no URL global).
 */

export interface VideoEmbed {
  provider: 'youtube' | 'vimeo';
  id: string;
  /** Player URL; YouTube uses the no-cookie domain and only loads after the guest presses play. */
  embedUrl: string;
  /** Preview image (YouTube only). */
  thumbnail: string | null;
}

const YOUTUBE = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/;
const VIMEO = /^https:\/\/(?:www\.)?(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d{6,12})(?:[?#/].*)?$/;

/** Embeddable video from a YouTube or Vimeo link, or null for anything else. */
export function videoEmbed(url: string): VideoEmbed | null {
  const link = url.trim();
  const yt = YOUTUBE.exec(link);
  if (yt) {
    const id = yt[1]!;
    return {
      provider: 'youtube',
      id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`,
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }
  const vm = VIMEO.exec(link);
  if (vm) {
    const id = vm[1]!;
    return { provider: 'vimeo', id, embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1`, thumbnail: null };
  }
  return null;
}

const PLATFORMS: Array<[RegExp, string]> = [
  [/^https:\/\/([a-z0-9-]+\.)*(youtube\.com|youtu\.be)\//i, 'YouTube'],
  [/^https:\/\/([a-z0-9-]+\.)*instagram\.com\//i, 'Instagram'],
  [/^https:\/\/([a-z0-9-]+\.)*zoom\.us\//i, 'Zoom'],
  [/^https:\/\/meet\.google\.com\//i, 'Google Meet'],
  [/^https:\/\/([a-z0-9-]+\.)*tiktok\.com\//i, 'TikTok'],
  [/^https:\/\/([a-z0-9-]+\.)*facebook\.com\//i, 'Facebook'],
];

/** "YouTube", "Zoom", ... for a live-stream link; null when unknown. */
export function streamPlatform(url: string): string | null {
  const link = url.trim();
  return PLATFORMS.find(([re]) => re.test(link))?.[1] ?? null;
}
