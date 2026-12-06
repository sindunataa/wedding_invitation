import {
  type EventKind,
  invitationLifecycle,
  type PartnerRole,
  type PersonDto,
  type PublicWeddingInfo,
  todayIn,
  type WeddingDetailDto,
  type WeddingEventDto,
  type WeddingStatus,
  type WeddingSummaryDto,
  type WeddingTimezone,
} from '@wedding/types';
import type { WeddingCoupleRecord, WeddingEventRecord, WeddingRecord } from '../database/schema';
import type { WeddingAggregate } from './weddings.repository';

/** Postgres returns "08:00:00"; the API speaks "08:00". */
const hhmm = (time: string) => time.slice(0, 5);

export function toPersonDto(rows: WeddingCoupleRecord[], role: PartnerRole): PersonDto {
  const row = rows.find((r) => r.role === role);
  return {
    fullName: row?.fullName ?? null,
    nickname: row?.nickname ?? '',
    fatherName: row?.fatherName ?? null,
    motherName: row?.motherName ?? null,
    childOrder: row?.childOrder ?? null,
    instagram: row?.instagram ?? null,
  };
}

export function toEventDto(event: WeddingEventRecord): WeddingEventDto {
  return {
    id: event.id,
    kind: event.kind as EventKind,
    name: event.name,
    date: event.date,
    startTime: hhmm(event.startTime),
    endTime: event.endTime ? hhmm(event.endTime) : null,
    venueName: event.venueName,
    address: event.address,
    mapsUrl: event.mapsUrl,
  };
}

export function toSummaryDto(wedding: WeddingRecord, firstEventDate: string | null): WeddingSummaryDto {
  return {
    id: wedding.id,
    slug: wedding.slug,
    title: wedding.title,
    status: wedding.status as WeddingStatus,
    publishedAt: wedding.publishedAt?.toISOString() ?? null,
    firstEventDate,
    plan: wedding.plan ?? null,
    updatedAt: wedding.updatedAt.toISOString(),
  };
}

/** Active period and phase as of `now`, in the wedding's time zone. */
export function lifecycleOf({ wedding, events }: WeddingAggregate, now = new Date()) {
  const lastEventDate = events.map((e) => e.date).sort().at(-1) ?? null;
  return invitationLifecycle(wedding, lastEventDate, todayIn(wedding.timezone, now));
}

export function toDetailDto(aggregate: WeddingAggregate): WeddingDetailDto {
  const { wedding, couple, events } = aggregate;
  const firstEventDate = events.map((e) => e.date).sort()[0] ?? null;
  return {
    ...toSummaryDto(wedding, firstEventDate),
    timezone: wedding.timezone as WeddingTimezone,
    couple: { groom: toPersonDto(couple, 'groom'), bride: toPersonDto(couple, 'bride') },
    events: events.map(toEventDto),
    identity: { locked: wedding.plan !== null, correctionsLeft: wedding.identityCorrectionsLeft },
    lifecycle: lifecycleOf(aggregate),
    previewLink:
      wedding.previewToken && wedding.previewExpiresAt && wedding.previewExpiresAt > new Date()
        ? { token: wedding.previewToken, expiresAt: wedding.previewExpiresAt.toISOString() }
        : null,
    createdAt: wedding.createdAt.toISOString(),
  };
}

export function toPublicInfo(aggregate: WeddingAggregate): PublicWeddingInfo {
  const detail = toDetailDto(aggregate);
  return {
    slug: detail.slug,
    title: detail.title,
    timezone: detail.timezone,
    couple: detail.couple,
    events: detail.events.map(({ id: _id, ...event }) => event),
  };
}
