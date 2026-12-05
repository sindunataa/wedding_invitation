import type {
  EventKind,
  PartnerRole,
  PersonDto,
  PublicWeddingInfo,
  WeddingDetailDto,
  WeddingEventDto,
  WeddingStatus,
  WeddingSummaryDto,
  WeddingTimezone,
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

export function toDetailDto({ wedding, couple, events }: WeddingAggregate): WeddingDetailDto {
  const firstEventDate = events.map((e) => e.date).sort()[0] ?? null;
  return {
    ...toSummaryDto(wedding, firstEventDate),
    timezone: wedding.timezone as WeddingTimezone,
    couple: { groom: toPersonDto(couple, 'groom'), bride: toPersonDto(couple, 'bride') },
    events: events.map(toEventDto),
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
