import { describe, expect, it } from 'vitest';
import { checkIdentity, type IdentitySnapshot, identityOf, isSameName, sameIdentity } from '../src';

const locked: IdentitySnapshot = {
  groom: { fullName: 'Sindu Kaya', nickname: 'Sindu' },
  bride: { fullName: 'Princess Niya', nickname: 'Niya' },
  dates: ['2027-07-10', '2027-07-11'],
};
const edit = (patch: Partial<IdentitySnapshot>): IdentitySnapshot => ({ ...locked, ...patch });

describe('isSameName', () => {
  it('ignores case, spacing and punctuation', () => {
    expect(isSameName('Sindu Kaya', '  sindu   KAYA ')).toBe(true);
    expect(isSameName('Niya', 'Níya')).toBe(true);
  });

  it('allows one typo, not two', () => {
    expect(isSameName('Sindu', 'Sindy')).toBe(true);
    expect(isSameName('Princess Niya', 'Princes Niya')).toBe(true);
    expect(isSameName('Sindu', 'Sandi')).toBe(false);
    expect(isSameName('Princess Niya', 'Princess Maya')).toBe(false);
  });

  it('allows something added around the whole name', () => {
    expect(isSameName('Sindu Kaya', 'Sindu Kaya, S.Kom.')).toBe(true);
    expect(isSameName('Sindu Kaya', 'dr. Sindu Kaya')).toBe(true);
    expect(isSameName('Sindu Kaya', 'Sindu Kayana')).toBe(false); // a word changed, not added
    expect(isSameName('Sindu Kaya', 'Budi Kaya')).toBe(false);
  });
});

describe('checkIdentity', () => {
  it('finds nothing to pay for in the same data', () => {
    expect(checkIdentity(locked, locked)).toEqual({ changes: [], lock: locked });
  });

  it('describes a changed name', () => {
    const next = edit({ bride: { fullName: 'Ayu Lestari', nickname: 'Ayu' } });
    expect(checkIdentity(locked, next).changes).toEqual([
      'Nama lengkap mempelai wanita: "Princess Niya" → "Ayu Lestari"',
      'Nama panggilan mempelai wanita: "Niya" → "Ayu"',
    ]);
  });

  it('keeps the lock on free edits, except to fill an empty name', () => {
    const empty = edit({ groom: { fullName: null, nickname: 'Sindu' } });
    const next = edit({ groom: { fullName: 'Sindu Kaya', nickname: 'Sindy' } });
    expect(checkIdentity(empty, next)).toEqual({
      changes: [],
      lock: edit({ groom: { fullName: 'Sindu Kaya', nickname: 'Sindu' } }),
    });
  });

  it('treats a cleared name as free', () => {
    expect(checkIdentity(locked, edit({ groom: { fullName: null, nickname: 'Sindu' } })).changes).toEqual([]);
  });

  it('counts a new date, not a dropped one', () => {
    expect(checkIdentity(locked, edit({ dates: ['2027-07-10'] })).changes).toEqual([]);
    expect(checkIdentity(locked, edit({ dates: ['2027-07-10', '2027-07-12'] })).changes).toEqual([
      'Tanggal acara: 10 Juli 2027, 11 Juli 2027 → 10 Juli 2027, 12 Juli 2027',
    ]);
  });

  it('takes the first dates for free when none were locked', () => {
    expect(checkIdentity(edit({ dates: [] }), locked)).toEqual({ changes: [], lock: locked });
  });
});

describe('identityOf', () => {
  it('keeps names and the distinct sorted dates', () => {
    const snapshot = identityOf({
      couple: {
        groom: { fullName: 'Sindu Kaya', nickname: 'Sindu' },
        bride: { fullName: 'Princess Niya', nickname: 'Niya' },
      },
      events: [{ date: '2027-07-11' }, { date: '2027-07-10' }, { date: '2027-07-10' }],
    });
    expect(sameIdentity(snapshot, locked)).toBe(true);
  });
});
