import { describe, expect, it } from 'vitest';
import { audioExtension, sniffMedia } from '../src/assets/media-sniffer';

const pad = (head: Buffer | string) => Buffer.concat([Buffer.isBuffer(head) ? head : Buffer.from(head, 'latin1'), Buffer.alloc(32)]);

describe('sniffMedia', () => {
  it.each([
    ['ID3 mp3', pad('ID3\x04'), 'audio/mpeg'],
    ['frame-sync mp3', pad(Buffer.from([0xff, 0xfb, 0x90, 0x00])), 'audio/mpeg'],
    ['ogg', pad('OggS'), 'audio/ogg'],
    ['flac', pad('fLaC'), 'audio/flac'],
    ['wav', pad('RIFF\x00\x00\x00\x00WAVE'), 'audio/wav'],
    ['webm', pad(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])), 'video/webm'],
    ['m4a', pad('\x00\x00\x00\x20ftypM4A '), 'audio/mp4'],
    ['mp4', pad('\x00\x00\x00\x20ftypisom'), 'video/mp4'],
  ])('%s', (_name, buf, mime) => {
    expect(sniffMedia(buf)?.mime).toBe(mime);
  });

  it('gives audio-only content audio extensions', () => {
    expect(audioExtension(sniffMedia(pad(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])))!)).toBe('weba');
    expect(audioExtension(sniffMedia(pad('\x00\x00\x00\x20ftypisom'))!)).toBe('m4a');
    expect(audioExtension(sniffMedia(pad('OggS'))!)).toBe('ogg');
  });

  it('does not take images or text for media', () => {
    expect(sniffMedia(pad(Buffer.from([0xff, 0xd8, 0xff, 0xe0])))).toBeNull(); // JPEG
    expect(sniffMedia(pad('\x89PNG\r\n\x1a\n'))).toBeNull();
    expect(sniffMedia(pad('<?php echo 1;'))).toBeNull();
    expect(sniffMedia(Buffer.from('ID3'))).toBeNull(); // too short
  });
});
