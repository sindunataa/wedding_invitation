/**
 * Kunci nama/tanggal: once a wedding has a plan, the couple's names and the event dates are locked
 * to what they were then. Typo fixes stay free; anything else uses one identity correction (one
 * comes with the plan, more are sold as an add-on). This keeps one paid invitation from being
 * reused for another couple or another date.
 *
 * Changes are measured against the locked values, not the previous save, so small free edits
 * cannot add up to a different name.
 */

export interface LockedPerson {
  fullName: string | null;
  nickname: string;
}

export interface IdentitySnapshot {
  groom: LockedPerson;
  bride: LockedPerson;
  /** Distinct event dates (YYYY-MM-DD), sorted. */
  dates: string[];
}

interface IdentitySource {
  couple: { groom: LockedPerson; bride: LockedPerson };
  events: ReadonlyArray<{ date: string }>;
}

export function identityOf(source: IdentitySource): IdentitySnapshot {
  const person = (p: LockedPerson): LockedPerson => ({ fullName: p.fullName, nickname: p.nickname });
  return {
    groom: person(source.couple.groom),
    bride: person(source.couple.bride),
    dates: [...new Set(source.events.map((e) => e.date))].sort(),
  };
}

/** Lowercase letters and digits only, single spaces: "  Sindu  KAYA, S.Kom." → "sindu kaya s kom". */
function normalizeName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length]!;
}

/**
 * Still the same name: equal apart from case, spacing and punctuation, one typo (a letter added,
 * dropped or swapped for another), or the locked name with something added around it
 * ("Sindu Kaya" → "Sindu Kaya, S.Kom."). Two letters can already make another name (Niya → Maya).
 */
export function isSameName(locked: string, next: string): boolean {
  const a = normalizeName(locked);
  const b = normalizeName(next);
  if (a === b || (a.length > 0 && ` ${b} `.includes(` ${a} `))) return true;
  return editDistance(a, b) <= 1;
}

const LABELS = {
  groom: { fullName: 'Nama lengkap mempelai pria', nickname: 'Nama panggilan mempelai pria' },
  bride: { fullName: 'Nama lengkap mempelai wanita', nickname: 'Nama panggilan mempelai wanita' },
} as const;

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export interface IdentityCheck {
  /** Changes that need a correction, as sentences. Empty = the save is free. */
  changes: string[];
  /**
   * The lock to keep after a free save: fields that were still empty when locked take their first
   * value. After a paid correction the lock becomes `identityOf(next)` instead.
   */
  lock: IdentitySnapshot;
}

/**
 * What `next` changes in the locked identity.
 * - A name differs when isSameName says so; clearing a name is free (it says nothing new), and a
 *   name that was empty when locked can be filled once for free.
 * - Dates: a date that was not locked (moving an event, or adding one on a new day) is a change;
 *   dropping an event is free. With no dates locked, the first dates are free.
 */
export function checkIdentity(locked: IdentitySnapshot, next: IdentitySnapshot): IdentityCheck {
  const changes: string[] = [];
  const lock: IdentitySnapshot = {
    groom: { ...locked.groom },
    bride: { ...locked.bride },
    dates: [...locked.dates],
  };

  for (const role of ['groom', 'bride'] as const) {
    for (const field of ['fullName', 'nickname'] as const) {
      const before = locked[role][field];
      const after = next[role][field];
      if (!after) continue;
      if (!before) {
        lock[role][field] = after;
      } else if (!isSameName(before, after)) {
        changes.push(`${LABELS[role][field]}: "${before}" → "${after}"`);
      }
    }
  }

  if (locked.dates.length === 0) {
    lock.dates = [...next.dates];
  } else {
    const added = next.dates.filter((d) => !locked.dates.includes(d));
    if (added.length > 0) {
      changes.push(
        `Tanggal acara: ${locked.dates.map(formatDate).join(', ')} → ${next.dates.map(formatDate).join(', ')}`,
      );
    }
  }

  return { changes, lock };
}

/** WeddingDetailDto.identity */
export interface IdentityLockInfo {
  /** True once the wedding has a plan. */
  locked: boolean;
  correctionsLeft: number;
}

export function sameIdentity(a: IdentitySnapshot, b: IdentitySnapshot): boolean {
  const same = (x: LockedPerson, y: LockedPerson) => x.fullName === y.fullName && x.nickname === y.nickname;
  return same(a.groom, b.groom) && same(a.bride, b.bride) && a.dates.join() === b.dates.join();
}
