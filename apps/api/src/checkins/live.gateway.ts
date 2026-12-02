import { Logger } from '@nestjs/common';
import { type OnGatewayConnection, type OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { LIVE_EVENTS, LIVE_NAMESPACE, type LiveAuth, type ScreenArrival, type SessionEndedPayload } from '@wedding/types';
import type { Subscription } from 'rxjs';
import type { Namespace, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { SESSION_COOKIE } from '../auth/session-cookie.service';
import { WeddingsService } from '../weddings/weddings.service';
import { CheckinEvents } from './checkin-events';
import { CheckinsService } from './checkins.service';
import { USHER_COOKIE } from './usher-session';

const room = (weddingId: string) => `wedding:${weddingId}`;
/** Welcome screens get their own room: they must never receive the full check-in data. */
const screenRoom = (weddingId: string) => `screen:${weddingId}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "a=1; b=2" -> { a: '1', b: '2' } (the handshake carries the raw Cookie header). */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=');
    const key = at < 0 ? '' : part.slice(0, at).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(part.slice(at + 1).trim());
    } catch {
      out[key] = part.slice(at + 1).trim();
    }
  }
  return out;
}

/** What the gateway keeps on each socket. */
interface LiveSocketData {
  weddingId?: string;
  usherAccessId?: string;
  screen?: boolean;
}

/**
 * Live attendance feed. Browsers connect to /live with their cookies: the couple (logged in, owner
 * of the wedding they ask for) or an usher (a valid wi_usher session). Each joins its wedding's
 * room and receives every check-in change; nothing is accepted from clients. CORS comes from the
 * socket.io adapter set up in main.ts.
 */
@WebSocketGateway({ namespace: LIVE_NAMESPACE })
export class LiveGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(LiveGateway.name);
  private readonly subscriptions: Subscription[] = [];

  @WebSocketServer()
  private server!: Namespace;

  constructor(
    private readonly events: CheckinEvents,
    private readonly checkins: CheckinsService,
    private readonly auth: AuthService,
    private readonly weddings: WeddingsService,
  ) {}

  afterInit(): void {
    this.subscriptions.push(
      this.events.checkins$.subscribe(({ weddingId, event }) => {
        this.server.to(room(weddingId)).emit(LIVE_EVENTS.checkin, event);
        if (event.type === 'created') {
          const { guestName, groupName, pax, checkedInAt } = event.checkin;
          this.server.to(screenRoom(weddingId)).emit(LIVE_EVENTS.welcome, { guestName, groupName, pax, checkedInAt } satisfies ScreenArrival);
        }
      }),
      this.events.revoked$.subscribe((accessId) => void this.kickUshers(accessId)),
      this.events.screenClosed$.subscribe((weddingId) => void this.closeScreens(weddingId)),
    );
  }

  async handleConnection(socket: Socket): Promise<void> {
    try {
      const weddingId = await this.authorize(socket);
      if (!weddingId) return this.refuse(socket, 'Sesi tidak valid. Muat ulang halaman.');
      const data = socket.data as LiveSocketData;
      data.weddingId = weddingId;
      await socket.join(data.screen ? screenRoom(weddingId) : room(weddingId));
    } catch (err) {
      this.logger.warn(`Live connection refused: ${(err as Error).message}`);
      this.refuse(socket, 'Sesi tidak valid. Muat ulang halaman.');
    }
  }

  /** The wedding this socket may watch, or null. */
  private async authorize(socket: Socket): Promise<string | null> {
    const auth = (socket.handshake.auth ?? {}) as Partial<LiveAuth>;
    const cookies = parseCookies(socket.handshake.headers.cookie);
    if (auth.as === 'screen') {
      // A TV cannot type a PIN: the long secret link is the key (the couple can replace it).
      const weddingId = typeof auth.token === 'string' ? await this.checkins.validateScreen(auth.token) : null;
      if (weddingId) (socket.data as LiveSocketData).screen = true;
      return weddingId;
    }
    if (auth.as === 'usher') {
      const token = cookies[USHER_COOKIE];
      const access = token ? await this.checkins.validateSession(token) : null;
      if (!access) return null;
      (socket.data as LiveSocketData).usherAccessId = access.id;
      return access.weddingId;
    }
    if (auth.as === 'couple' && typeof auth.weddingId === 'string' && UUID.test(auth.weddingId)) {
      const token = cookies[SESSION_COOKIE];
      const session = token ? await this.auth.validateSession(token) : null;
      if (!session) return null;
      await this.weddings.assertOwned(auth.weddingId, session.user.id);
      return auth.weddingId;
    }
    return null;
  }

  private refuse(socket: Socket, reason: string): void {
    socket.emit(LIVE_EVENTS.sessionEnded, { reason } satisfies SessionEndedPayload);
    socket.disconnect(true);
  }

  /** A revoked usher link signs out every phone that used it, right away. */
  private async kickUshers(accessId: string): Promise<void> {
    for (const socket of await this.server.fetchSockets()) {
      if ((socket.data as LiveSocketData).usherAccessId === accessId) {
        socket.emit(LIVE_EVENTS.sessionEnded, { reason: 'Akses penerima tamu ini dicabut oleh mempelai.' } satisfies SessionEndedPayload);
        socket.disconnect(true);
      }
    }
  }

  private async closeScreens(weddingId: string): Promise<void> {
    for (const socket of await this.server.in(screenRoom(weddingId)).fetchSockets()) {
      socket.emit(LIVE_EVENTS.sessionEnded, { reason: 'Link Layar Sapa ini sudah diganti atau dihapus.' } satisfies SessionEndedPayload);
      socket.disconnect(true);
    }
  }

  onModuleDestroy(): void {
    for (const s of this.subscriptions) s.unsubscribe();
  }
}
