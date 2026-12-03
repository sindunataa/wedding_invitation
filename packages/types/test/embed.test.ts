import { describe, expect, it } from 'vitest';
import { streamPlatform, videoEmbed } from '../src';

describe('video links', () => {
  it('reads every common YouTube form', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=30',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share',
    ]) {
      expect(videoEmbed(url), url).toMatchObject({ provider: 'youtube', id: 'dQw4w9WgXcQ' });
    }
    expect(videoEmbed('https://youtu.be/dQw4w9WgXcQ')!.embedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1');
  });

  it('reads Vimeo links', () => {
    expect(videoEmbed('https://vimeo.com/76979871')).toMatchObject({ provider: 'vimeo', id: '76979871', thumbnail: null });
    expect(videoEmbed('https://player.vimeo.com/video/76979871?h=x')!.embedUrl).toBe('https://player.vimeo.com/video/76979871?autoplay=1');
  });

  it('refuses anything else', () => {
    for (const url of ['', 'http://youtu.be/dQw4w9WgXcQ', 'https://evil.example/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)']) {
      expect(videoEmbed(url), url).toBeNull();
    }
  });
});

describe('live stream links', () => {
  it('names the platform', () => {
    expect(streamPlatform('https://www.youtube.com/live/abc')).toBe('YouTube');
    expect(streamPlatform('https://us05web.zoom.us/j/123')).toBe('Zoom');
    expect(streamPlatform('https://meet.google.com/abc-defg-hij')).toBe('Google Meet');
    expect(streamPlatform('https://www.instagram.com/dimas.ayu/live')).toBe('Instagram');
    expect(streamPlatform('https://instagram.com.evil.example/')).toBeNull();
    expect(streamPlatform('https://example.com/stream')).toBeNull();
  });
});
