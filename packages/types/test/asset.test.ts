import { DEFAULT_THEME, ornamentUrl } from '@wedding/design-schema';
import { describe, expect, it } from 'vitest';
import { resolveAssetUrl, resolveImageSrc } from '../src';

const assets = { abc: { url: 'https://cdn.example.com/abc.webp', kind: 'image' as const, width: 10, height: 10 } };

describe('resolveImageSrc', () => {
  it('serves known ornaments in the theme colours', () => {
    expect(resolveImageSrc('ornament:janur-kiri', assets, DEFAULT_THEME)).toBe(ornamentUrl('janur-kiri', DEFAULT_THEME));
    expect(resolveImageSrc('ornament:tidak-ada', assets, DEFAULT_THEME)).toBeNull();
  });

  it('falls back to assets and https URLs', () => {
    expect(resolveImageSrc('asset:abc', assets, DEFAULT_THEME)).toBe(assets.abc.url);
    expect(resolveImageSrc('asset:missing', assets, DEFAULT_THEME)).toBeNull();
    expect(resolveImageSrc('https://x.test/a.png', assets, DEFAULT_THEME)).toBe('https://x.test/a.png');
    expect(resolveImageSrc(undefined, assets, DEFAULT_THEME)).toBeNull();
    expect(resolveAssetUrl('ornament:janur-kiri', assets)).toBeNull();
  });
});
