import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { CheckinLiveEvent } from '@wedding/types';
import { Subject } from 'rxjs';

export interface WeddingCheckinEvent {
  weddingId: string;
  event: CheckinLiveEvent;
}

/**
 * In-process bus between the check-in service (which publishes) and the live gateway (which
 * forwards to connected browsers). One API instance only; with several, put a Redis adapter behind
 * the gateway.
 */
@Injectable()
export class CheckinEvents implements OnModuleDestroy {
  readonly checkins$ = new Subject<WeddingCheckinEvent>();
  /** An usher link was revoked: phones using it must be disconnected. */
  readonly revoked$ = new Subject<string>();
  /** The welcome screen link of a wedding was replaced or removed: screens must disconnect. */
  readonly screenClosed$ = new Subject<string>();

  publish(weddingId: string, event: CheckinLiveEvent): void {
    this.checkins$.next({ weddingId, event });
  }

  revoked(accessId: string): void {
    this.revoked$.next(accessId);
  }

  screenClosed(weddingId: string): void {
    this.screenClosed$.next(weddingId);
  }

  onModuleDestroy(): void {
    this.checkins$.complete();
    this.revoked$.complete();
    this.screenClosed$.complete();
  }
}
