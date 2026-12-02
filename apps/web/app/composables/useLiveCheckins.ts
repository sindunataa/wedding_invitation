import { type CheckinLiveEvent, LIVE_EVENTS, LIVE_NAMESPACE, type LiveAuth, type ScreenArrival, type SessionEndedPayload } from '@wedding/types';
import type { Socket } from 'socket.io-client';

interface Handlers {
  /** Called on every (re)connect: fetch a fresh snapshot, events missed while offline are lost. */
  sync?: () => void;
  event?: (event: CheckinLiveEvent) => void;
  /** Welcome screens only. */
  welcome?: (arrival: ScreenArrival) => void;
  /** The server refused or ended the session (logged out, usher link revoked). */
  ended?: (reason: string) => void;
}

/**
 * Live attendance feed over socket.io (API origin, namespace /live, cookies for auth). socket.io
 * reconnects on its own; `connected` drives the "Live" badge and the polling fallback.
 */
export function useLiveCheckins(auth: () => LiveAuth, on: Handlers) {
  const config = useRuntimeConfig();
  const connected = ref(false);
  let socket: Socket | null = null;

  async function connect() {
    if (import.meta.server || socket) return;
    const { io } = await import('socket.io-client');
    const origin = new URL(config.public.apiBase as string, window.location.href).origin;
    socket = io(`${origin}${LIVE_NAMESPACE}`, { withCredentials: true, auth: auth(), transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      connected.value = true;
      on.sync?.();
    });
    socket.on('disconnect', () => (connected.value = false));
    socket.on(LIVE_EVENTS.checkin, (event: CheckinLiveEvent) => on.event?.(event));
    socket.on(LIVE_EVENTS.welcome, (arrival: ScreenArrival) => on.welcome?.(arrival));
    socket.on(LIVE_EVENTS.sessionEnded, (payload: SessionEndedPayload) => {
      disconnect();
      on.ended?.(payload?.reason ?? 'Sesi berakhir.');
    });
  }

  function disconnect() {
    socket?.removeAllListeners();
    socket?.disconnect();
    socket = null;
    connected.value = false;
  }

  onBeforeUnmount(disconnect);
  return { connected, connect, disconnect };
}

/** Applies a live event to a newest-first check-in list (returns a new array). */
export function applyCheckinEvent<T extends { guestId: string; checkedInAt: string }>(list: T[], event: CheckinLiveEvent): T[] {
  if (event.type === 'summary') return list;
  if (event.type === 'deleted') return list.filter((c) => c.guestId !== event.guestId);
  const rest = list.filter((c) => c.guestId !== event.checkin.guestId);
  return [event.checkin as unknown as T, ...rest].sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
}
