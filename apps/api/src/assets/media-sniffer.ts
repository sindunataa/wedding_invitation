/**
 * Recognizes audio/video containers from their first bytes, so the file's content (not its name
 * or the browser's claim) decides what we store and how we serve it.
 */
export interface SniffedMedia {
  mime: string;
  ext: string;
  /** "audio" for audio-only containers; MP4/WebM may hold video too. */
  family: 'audio' | 'av';
}

const ascii = (buf: Buffer, start: number, end: number) => buf.subarray(start, end).toString('latin1');

export function sniffMedia(buf: Buffer): SniffedMedia | null {
  if (buf.length < 12) return null;
  if (ascii(buf, 0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0)) {
    return { mime: 'audio/mpeg', ext: 'mp3', family: 'audio' };
  }
  if (ascii(buf, 0, 4) === 'OggS') return { mime: 'audio/ogg', ext: 'ogg', family: 'audio' };
  if (ascii(buf, 0, 4) === 'fLaC') return { mime: 'audio/flac', ext: 'flac', family: 'audio' };
  if (ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 12) === 'WAVE') return { mime: 'audio/wav', ext: 'wav', family: 'audio' };
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mime: 'video/webm', ext: 'webm', family: 'av' };
  }
  if (ascii(buf, 4, 8) === 'ftyp') {
    const brand = ascii(buf, 8, 12);
    return brand.startsWith('M4A') ? { mime: 'audio/mp4', ext: 'm4a', family: 'audio' } : { mime: 'video/mp4', ext: 'mp4', family: 'av' };
  }
  return null;
}

/**
 * File extension for audio-only content. Static file servers pick the Content-Type from the
 * extension, so WebM/MP4 voice recordings get .weba/.m4a to be served as audio/*.
 */
export function audioExtension(media: SniffedMedia): string {
  if (media.ext === 'webm') return 'weba';
  if (media.ext === 'mp4') return 'm4a';
  return media.ext;
}
