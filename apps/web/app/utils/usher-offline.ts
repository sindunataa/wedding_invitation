import type { UsherRosterEntry } from '@wedding/types';

/**
 * What the usher's phone keeps for bad venue signal: the guest list (so QR scans and name search
 * still find people) and the check-ins waiting to be sent. Stored in localStorage per usher link;
 * every request carries a clientRef so resending one never counts twice.
 */
export interface QueuedCheckin {
  clientRef: string;
  kind: 'checkin' | 'walkin';
  body: Record<string, unknown>;
  /** Shown in the waiting list: the guest's name, or the scanned code. */
  label: string;
  queuedAt: string;
}

const key = (scope: string, what: string) => `wi_usher_${what}_v1:${scope}`;

function read<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(k: string, value: unknown): void {
  try {
    localStorage.setItem(k, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the queue lives in memory only.
  }
}

export const offlineStore = (scope: string) => ({
  loadQueue: () => read<QueuedCheckin[]>(key(scope, 'queue'), []),
  saveQueue: (items: QueuedCheckin[]) => write(key(scope, 'queue'), items),
  loadRoster: () => read<UsherRosterEntry[]>(key(scope, 'roster'), []),
  saveRoster: (guests: UsherRosterEntry[]) => write(key(scope, 'roster'), guests),
});

/** A failed request that never reached the server (no HTTP status): worth keeping for later. */
export const isOffline = (err: unknown) => apiStatus(err) === undefined;

export function newClientRef(): string {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}
