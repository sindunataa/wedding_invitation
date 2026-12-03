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
    if (brand.startsWith('M4A')) return { mime: 'audio/mp4', ext: 'm4a', family: 'audio' };
    // iPhone recordings: QuickTime; Safari and Chrome play their H.264/HEVC inside <video>.
    if (brand === 'qt  ') return { mime: 'video/quicktime', ext: 'mov', family: 'av' };
    return { mime: 'video/mp4', ext: 'mp4', family: 'av' };
  }
  return null;
}

/**
 * Whether an MP4/MOV/WebM file has a picture track (a "video" and not just sound in a video
 * container). MP4/MOV: a handler box ("hdlr") of type "vide". WebM: a video codec id in its header.
 */
export function hasVideoTrack(buf: Buffer, media: SniffedMedia): boolean {
  if (media.family !== 'av') return false;
  if (media.ext === 'webm') {
    const head = ascii(buf, 0, Math.min(buf.length, 256 * 1024));
    return /V_VP8|V_VP9|V_AV1|V_MPEG4/.test(head);
  }
  for (let at = buf.indexOf('hdlr'); at >= 0; at = buf.indexOf('hdlr', at + 4)) {
    if (ascii(buf, at + 12, at + 16) === 'vide') return true;
  }
  return false;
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
