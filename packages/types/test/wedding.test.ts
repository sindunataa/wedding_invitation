import { describe, expect, it } from 'vitest';
import {
  coupleSchema,
  createWeddingSchema,
  eventSchema,
  eventsSchema,
  eventStartInstant,
  formatEventDate,
  formatEventTime,
  getPublishIssues,
  slugify,
  slugSchema,
  toFieldErrors,
  updateWeddingSchema,
} from '../src';

function fieldErrors(result: { success: boolean; error?: { issues: any[] } }) {
  return result.success ? [] : toFieldErrors(result.error!.issues);
}

describe('slugify', () => {
  it.each([
    ['Rizky & Aisyah', 'rizky-aisyah'],
    ['  Dimas   &  Ayu  ', 'dimas-ayu'],
    ['José & Zoë', 'jose-zoe'],
    ['Budi_Santoso!!', 'budi-santoso'],
    ['&&&', ''],
  ])('%s -> %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('caps the length without a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(59)} b`);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('slugSchema', () => {
  it('normalizes case and whitespace', () => {
    expect(slugSchema.parse('  Rizky-Aisyah ')).toBe('rizky-aisyah');
  });

  it.each(['ab', 'rizky aisyah', '-rizky', 'rizky-', 'rizky--aisyah', 'rizky_aisyah', 'a'.repeat(61)])(
    'rejects %s',
    (slug) => {
      expect(slugSchema.safeParse(slug).success).toBe(false);
    },
  );

  it.each(['login', 'dashboard', 'api', 'Status'])('rejects reserved word %s', (slug) => {
    const result = slugSchema.safeParse(slug);
    expect(fieldErrors(result)[0]?.message).toBe('Alamat ini tidak bisa dipakai');
  });

  it('accepts digits', () => {
    expect(slugSchema.parse('rizky-aisyah-2026')).toBe('rizky-aisyah-2026');
  });
});

describe('createWeddingSchema / updateWeddingSchema', () => {
  it('requires both nicknames and a slug', () => {
    const result = createWeddingSchema.safeParse({ groomNickname: ' ', brideNickname: '', slug: '' });
    expect(fieldErrors(result).map((e) => e.path)).toEqual(['groomNickname', 'brideNickname', 'slug']);
  });

  it('accepts a full update', () => {
    expect(
      updateWeddingSchema.parse({ title: ' Rizky & Aisyah ', slug: 'rizky-aisyah', timezone: 'Asia/Makassar' }),
    ).toEqual({ title: 'Rizky & Aisyah', slug: 'rizky-aisyah', timezone: 'Asia/Makassar' });
  });

  it('rejects an unknown time zone', () => {
    const result = updateWeddingSchema.safeParse({ title: 'x', slug: 'rizky-aisyah', timezone: 'Asia/Tokyo' });
    expect(fieldErrors(result)).toEqual([{ path: 'timezone', message: 'Zona waktu tidak valid' }]);
  });
});

describe('coupleSchema', () => {
  const person = { nickname: 'Rizky' };

  it('turns empty optional fields into null and strips @ from instagram', () => {
    expect(
      coupleSchema.parse({
        groom: { ...person, fullName: '  ', instagram: '@rizky.p' },
        bride: { nickname: 'Aisyah', fullName: 'Aisyah Putri', fatherName: '' },
      }),
    ).toEqual({
      groom: {
        fullName: null,
        nickname: 'Rizky',
        fatherName: null,
        motherName: null,
        childOrder: null,
        instagram: 'rizky.p',
      },
      bride: {
        fullName: 'Aisyah Putri',
        nickname: 'Aisyah',
        fatherName: null,
        motherName: null,
        childOrder: null,
        instagram: null,
      },
    });
  });

  it('rejects an invalid instagram handle', () => {
    const result = coupleSchema.safeParse({
      groom: { ...person, instagram: 'bukan handle' },
      bride: { nickname: 'Aisyah' },
    });
    expect(fieldErrors(result)).toEqual([{ path: 'groom.instagram', message: 'Username Instagram tidak valid' }]);
  });
});

describe('eventSchema', () => {
  const base = {
    kind: 'akad',
    name: 'Akad Nikah',
    date: '2026-12-12',
    startTime: '08:00',
    venueName: 'Masjid Agung',
  };

  it('accepts a minimal event and fills nulls', () => {
    expect(eventSchema.parse({ ...base, endTime: '', mapsUrl: '', address: '' })).toEqual({
      ...base,
      endTime: null,
      address: null,
      mapsUrl: null,
    });
  });

  it('rejects an end time before the start time', () => {
    expect(fieldErrors(eventSchema.safeParse({ ...base, endTime: '07:00' }))).toEqual([
      { path: 'endTime', message: 'Jam selesai harus setelah jam mulai' },
    ]);
  });

  it.each([
    ['date', '2026-02-30'],
    ['date', '12-12-2026'],
    ['startTime', '24:00'],
    ['startTime', '8:00'],
    ['kind', 'pesta'],
  ])('rejects %s = %s', (field, value) => {
    expect(fieldErrors(eventSchema.safeParse({ ...base, [field]: value })).map((e) => e.path)).toEqual([field]);
  });

  it('requires https maps links', () => {
    expect(
      fieldErrors(eventSchema.safeParse({ ...base, mapsUrl: 'http://maps.google.com/x' }))[0]?.message,
    ).toBe('Link harus alamat lengkap yang diawali https://');
    expect(eventSchema.safeParse({ ...base, mapsUrl: 'https://maps.app.goo.gl/abc' }).success).toBe(true);
  });

  it('limits the number of events', () => {
    const events = Array.from({ length: 11 }, () => base);
    expect(fieldErrors(eventsSchema.safeParse({ events }))).toEqual([
      { path: 'events', message: 'Maksimal 10 acara' },
    ]);
  });
});

describe('getPublishIssues', () => {
  const person = { fullName: 'X', nickname: 'X', fatherName: null, motherName: null, childOrder: null, instagram: null };

  it('lists what is missing', () => {
    expect(
      getPublishIssues({
        couple: { groom: { ...person, fullName: null }, bride: person },
        events: [],
      }),
    ).toEqual(['Nama lengkap mempelai pria belum diisi', 'Belum ada acara']);
  });

  it('is empty when ready', () => {
    const event = {
      id: '1',
      kind: 'akad' as const,
      name: 'Akad',
      date: '2026-12-12',
      startTime: '08:00',
      endTime: null,
      venueName: 'Masjid',
      address: null,
      mapsUrl: null,
    };
    expect(getPublishIssues({ couple: { groom: person, bride: person }, events: [event] })).toEqual([]);
  });
});

describe('formatting', () => {
  it('formats dates in Indonesian without shifting the day', () => {
    expect(formatEventDate('2026-12-12')).toBe('Sabtu, 12 Desember 2026');
    expect(formatEventDate('2027-01-01')).toBe('Jumat, 1 Januari 2027');
  });

  it('formats time ranges with the zone label', () => {
    expect(formatEventTime('08:00', '10:30', 'Asia/Jakarta')).toBe('08.00 – 10.30 WIB');
    expect(formatEventTime('19:00:00', null, 'Asia/Makassar')).toBe('19.00 WITA – selesai');
  });

  it('computes the absolute start instant', () => {
    expect(eventStartInstant('2026-12-12', '08:00', 'Asia/Jakarta').toISOString()).toBe('2026-12-12T01:00:00.000Z');
    expect(eventStartInstant('2026-12-12', '08:00', 'Asia/Jayapura').toISOString()).toBe('2026-12-11T23:00:00.000Z');
  });
});

describe('buildPlaceholderData', () => {
  it('flattens the wedding for text placeholders', async () => {
    const { buildPlaceholderData } = await import('../src');
    const person = (nickname: string, fullName: string | null) => ({
      fullName,
      nickname,
      fatherName: 'Bapak A',
      motherName: null,
      childOrder: 'Putra pertama',
      instagram: 'insta',
    });
    const event = (kind: 'akad' | 'resepsi' | 'ngunduh-mantu', startTime: string) => ({
      kind,
      name: kind,
      date: '2026-12-12',
      startTime,
      endTime: null,
      venueName: `Tempat ${kind}`,
      address: null,
      mapsUrl: null,
    });
    const data = buildPlaceholderData(
      {
        timezone: 'Asia/Jakarta',
        couple: { groom: person('Rizky', 'Rizky Pratama'), bride: person('Aisyah', null) },
        events: [event('akad', '08:00'), event('akad', '09:00'), event('ngunduh-mantu', '10:00')],
      },
      'Sindu',
    );
    expect(data.couple.groom).toEqual({
      name: 'Rizky Pratama',
      fullName: 'Rizky Pratama',
      nickname: 'Rizky',
      father: 'Bapak A',
      mother: '',
      childOrder: 'Putra pertama',
      instagram: '@insta',
    });
    expect(data.couple.bride.name).toBe('Aisyah');
    expect(data.events.akad).toEqual({
      name: 'akad',
      date: 'Sabtu, 12 Desember 2026',
      time: '08.00 WIB – selesai',
      venue: 'Tempat akad',
      address: '',
    });
    expect(Object.keys(data.events)).toEqual(['akad', 'ngunduh_mantu']);
    expect(data.guest.name).toBe('Sindu');
  });
});
