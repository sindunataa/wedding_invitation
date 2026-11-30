import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  extractPlaceholders,
  resolveColor,
  resolveFont,
  resolvePlaceholders,
} from '../src';

const data = {
  couple: {
    groom: { nickname: 'Rizky' },
    bride: { nickname: 'Aisyah' },
  },
  guest: { name: 'Sindu' },
  count: 3,
  empty: null,
};

describe('placeholders', () => {
  it('extracts distinct paths in order', () => {
    expect(
      extractPlaceholders('{{couple.groom.nickname}} & {{ couple.bride.nickname }} {{couple.groom.nickname}}'),
    ).toEqual(['couple.groom.nickname', 'couple.bride.nickname']);
  });

  it('replaces known paths', () => {
    expect(resolvePlaceholders('{{couple.groom.nickname}} & {{couple.bride.nickname}}', data)).toBe(
      'Rizky & Aisyah',
    );
    expect(resolvePlaceholders('Kepada Yth.\n{{ guest.name }}', data)).toBe('Kepada Yth.\nSindu');
    expect(resolvePlaceholders('{{count}} tamu', data)).toBe('3 tamu');
  });

  it('removes missing values by default and keeps them on request', () => {
    expect(resolvePlaceholders('Hai {{guest.title}}!', data)).toBe('Hai !');
    expect(resolvePlaceholders('Hai {{guest.title}}!', data, { missing: 'keep' })).toBe(
      'Hai {{guest.title}}!',
    );
    expect(resolvePlaceholders('{{empty}}', data)).toBe('');
  });

  it('does not insert objects or walk the prototype chain', () => {
    expect(resolvePlaceholders('{{couple}}', data)).toBe('');
    expect(resolvePlaceholders('{{guest.constructor}}', data)).toBe('');
    expect(resolvePlaceholders('{{__proto__}}', data)).toBe('');
  });

  it('leaves text without placeholders unchanged', () => {
    expect(resolvePlaceholders('The Wedding of {single braces}', data)).toBe(
      'The Wedding of {single braces}',
    );
  });
});

describe('theme tokens', () => {
  it('resolves color tokens and passes hex through', () => {
    expect(resolveColor('$primary', DEFAULT_THEME)).toBe('#8B7355');
    expect(resolveColor('#123456', DEFAULT_THEME)).toBe('#123456');
  });

  it('resolves font tokens and passes family names through', () => {
    expect(resolveFont('$script', DEFAULT_THEME)).toBe('Great Vibes');
    expect(resolveFont('Cormorant Garamond', DEFAULT_THEME)).toBe('Cormorant Garamond');
  });
});
