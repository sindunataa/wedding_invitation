import { randomInt } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  CHECKIN_CODE,
  CHECKIN_LIMITS,
  type CheckinDto,
  type CheckinInput,
  type CheckinListResponse,
  type CheckinMethod,
  type CheckinPassDto,
  type CheckinResultResponse,
  type CheckinSettingsDto,
  type CheckinSettingsInput,
  type CheckinSummary,
  type CheckinUpdateInput,
  checkinCodeFromScan,
  type CreateUsherAccessResponse,
  DEFAULT_WELCOME_TEXT,
  GUEST_LIMITS,
  type PublicWeddingInfo,
  type RsvpStatus,
  SCREEN_TOKEN,
  type ScreenInfoResponse,
  type UsherAccessDto,
  type UsherAccessInput,
  type UsherGuestDto,
  type UsherLoginInput,
  type UsherMeResponse,
  type UsherRosterEntry,
  type UsherWeddingDto,
  WEDDING_TIMEZONES,
  type WalkInInput,
  type WeddingTimezone,
} from '@wedding/types';
import { PasswordService } from '../auth/password.service';
import { generateToken, hashToken } from '../auth/tokens';
import { isUniqueViolation } from '../database/errors';
import type { CheckinSettingsRecord, UsherAccessRecord } from '../database/schema';
import { DesignsService } from '../designs/designs.service';
import { generateCheckinCode, generateGuestToken } from '../guests/guest-token';
import { PlansService } from '../plans/plans.service';
import { WeddingsService } from '../weddings/weddings.service';
import { CheckinEvents } from './checkin-events';
import { type CheckinRow, CheckinsRepository, type GuestForCheckin } from './checkins.repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_INVALID = 'Link penerima tamu tidak berlaku. Minta link baru kepada mempelai.';
const QR_UNKNOWN = 'QR tidak dikenal. Pastikan yang dipindai adalah QR undangan ini.';
/** Shown in the check-in list when the couple checked the guest in themselves. */
export const COUPLE_LABEL = 'Mempelai';
const DAY_MS = 24 * 3600_000;

/** Who is checking guests in: an usher link, or the couple from the dashboard. */
export type CheckinActor = { kind: 'usher'; access: UsherAccessRecord } | { kind: 'couple'; userId: string };

@Injectable()
export class CheckinsService {
  constructor(
    private readonly repo: CheckinsRepository,
    private readonly weddings: WeddingsService,
    private readonly passwords: PasswordService,
    private readonly events: CheckinEvents,
    private readonly designs: DesignsService,
    private readonly plans: PlansService,
  ) {}

  // ------------------------------------------------------------------ desk settings & welcome screen (couple)

  async getSettings(weddingId: string, ownerId: string): Promise<CheckinSettingsDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    return toSettingsDto(await this.repo.findSettings(weddingId));
  }

  async saveSettings(weddingId: string, ownerId: string, input: CheckinSettingsInput): Promise<CheckinSettingsDto> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const settings = toSettingsDto(await this.repo.saveSettings(weddingId, input));
    // Stock changes the "souvenirs left" figure everyone sees.
    this.events.publish(weddingId, { type: 'summary', summary: await this.summary(weddingId) });
    return settings;
  }

  /** A new welcome screen link (the previous one stops working at once). */
  async createScreenLink(weddingId: string, ownerId: string): Promise<string> {
    await this.weddings.assertOwned(weddingId, ownerId);
    await this.plans.assertFeature(weddingId, 'checkin');
    const token = generateToken();
    await this.repo.saveSettings(weddingId, { screenTokenHash: hashToken(token) });
    this.events.screenClosed(weddingId);
    return token;
  }

  async removeScreenLink(weddingId: string, ownerId: string): Promise<void> {
    await this.weddings.assertOwned(weddingId, ownerId);
    await this.repo.saveSettings(weddingId, { screenTokenHash: null });
    this.events.screenClosed(weddingId);
  }

  /** The wedding behind a welcome screen link, or null. */
  async validateScreen(token: string): Promise<string | null> {
    if (!SCREEN_TOKEN.test(token)) return null;
    return (await this.repo.findSettingsByScreenHash(hashToken(token)))?.weddingId ?? null;
  }

  async screenInfo(token: string): Promise<ScreenInfoResponse> {
    const weddingId = await this.validateScreen(token);
    if (!weddingId) throw new NotFoundException('Link Layar Sapa tidak berlaku. Minta link baru kepada mempelai.');
    const [info, settings, design, recent, summary] = await Promise.all([
      this.weddings.getInfoById(weddingId),
      this.repo.findSettings(weddingId),
      this.designs.findDocument(weddingId),
      this.repo.recentArrivals(weddingId, CHECKIN_LIMITS.screenRecent),
      this.repo.summary(weddingId),
    ]);
    return {
      wedding: { ...toWeddingDto(info), date: info.events.map((e) => e.date).sort()[0] ?? null },
      theme: design?.theme ?? null,
      welcomeText: settings?.welcomeText || DEFAULT_WELCOME_TEXT,
      recent: recent.map((r) => ({ ...r, checkedInAt: r.checkedInAt.toISOString() })),
      checkedIn: summary.checkedIn,
    };
  }

  /** Totals plus the souvenir stock (for "souvenirs left"). */
  async summary(weddingId: string): Promise<CheckinSummary> {
    const [totals, settings] = await Promise.all([this.repo.summary(weddingId), this.repo.findSettings(weddingId)]);
    return { ...totals, souvenirStock: settings?.souvenirStock ?? null };
  }

  /** Every guest of the usher's wedding, for scanning and search without a connection. */
  async roster(access: UsherAccessRecord): Promise<UsherRosterEntry[]> {
    const rows = await this.repo.roster(access.weddingId, GUEST_LIMITS.maxGuests);
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      groupName: r.groupName,
      maxPax: r.maxPax,
      checkinCode: r.checkinCode,
      rsvp: r.rsvpStatus ? { status: r.rsvpStatus as RsvpStatus, pax: r.rsvpPax ?? 0 } : null,
      checkedIn: Boolean(r.checkedIn),
    }));
  }

  // ------------------------------------------------------------------ usher links (couple)

  async listAccesses(weddingId: string, ownerId: string, now = new Date()): Promise<UsherAccessDto[]> {
    await this.weddings.assertOwned(weddingId, ownerId);
    return (await this.repo.listAccesses(weddingId)).map((a) => toAccessDto(a, now));
  }

  async createAccess(weddingId: string, ownerId: string, input: UsherAccessInput, now = new Date()): Promise<CreateUsherAccessResponse> {
    await this.weddings.assertOwned(weddingId, ownerId);
    await this.plans.assertFeature(weddingId, 'checkin');
    const info = await this.weddings.getInfoById(weddingId);
    const expiresAt = accessExpiry(info, input.validUntil, now);
    if (expiresAt <= now) {
      throw new UnprocessableEntityException('Tanggal berlaku sudah lewat.');
    }
    const token = generateToken();
    const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const access = await this.repo.createAccess({
      weddingId,
      label: input.label,
      tokenHash: hashToken(token),
      pinHash: await this.passwords.hash(pin),
      expiresAt,
    });
    return { access: toAccessDto(access, now), token, pin };
  }

  async revokeAccess(weddingId: string, ownerId: string, accessId: string, now = new Date()): Promise<void> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const access = UUID.test(accessId) ? await this.repo.findAccessInWedding(weddingId, accessId) : undefined;
    if (!access) throw new NotFoundException('Akses penerima tamu tidak ditemukan');
    await this.repo.revokeAccess(access.id, now);
    this.events.revoked(access.id);
  }

  // ------------------------------------------------------------------ usher sessions

  /** Checks link + PIN and opens a session. Returns the session token (for the cookie). */
  async login(
    input: UsherLoginInput,
    meta: { userAgent?: string },
    now = new Date(),
  ): Promise<{ token: string; expiresAt: Date; me: UsherMeResponse }> {
    const access = await this.repo.findAccessByTokenHash(hashToken(input.token));
    if (!access || access.revokedAt || access.expiresAt <= now) {
      // Same cost as a real check, so response time does not tell valid links apart.
      await this.passwords.verifyDummy(input.pin);
      throw new UnauthorizedException(LINK_INVALID);
    }
    if (!(await this.passwords.verify(access.pinHash, input.pin))) {
      throw new UnauthorizedException('PIN salah.');
    }
    const token = generateToken();
    await this.repo.createSession({ id: hashToken(token), usherAccessId: access.id, expiresAt: access.expiresAt, userAgent: meta.userAgent });
    await this.repo.touchAccess(access.id, now);
    return { token, expiresAt: access.expiresAt, me: await this.me(access) };
  }

  /** The access behind a session cookie, or null when it is unknown, expired or revoked. */
  async validateSession(token: string, now = new Date()): Promise<UsherAccessRecord | null> {
    return (await this.repo.findActiveSession(hashToken(token), now)) ?? null;
  }

  async logout(token: string): Promise<void> {
    await this.repo.deleteSession(hashToken(token));
  }

  async me(access: UsherAccessRecord): Promise<UsherMeResponse> {
    const [info, settings, summary] = await Promise.all([
      this.weddings.getInfoById(access.weddingId),
      this.repo.findSettings(access.weddingId),
      this.summary(access.weddingId),
    ]);
    const s = toSettingsDto(settings);
    return {
      usher: { label: access.label, expiresAt: access.expiresAt.toISOString() },
      wedding: toWeddingDto(info),
      summary,
      settings: { souvenirEnabled: s.souvenirEnabled, souvenirAuto: s.souvenirAuto, angpaoEnabled: s.angpaoEnabled },
    };
  }

  async search(access: UsherAccessRecord, query: string): Promise<UsherGuestDto[]> {
    const rows = await this.repo.searchGuests(access.weddingId, query.trim().slice(0, 100), CHECKIN_LIMITS.searchResults);
    return rows.map(toUsherGuestDto);
  }

  // ------------------------------------------------------------------ check-ins (usher or couple)

  async listForOwner(weddingId: string, ownerId: string): Promise<CheckinListResponse> {
    await this.weddings.assertOwned(weddingId, ownerId);
    return this.list(weddingId);
  }

  async list(weddingId: string, limit?: number): Promise<CheckinListResponse> {
    const [rows, summary] = await Promise.all([this.repo.listCheckins(weddingId, limit), this.summary(weddingId)]);
    return { checkins: rows.map(toCheckinDto), summary };
  }

  async ownerWedding(weddingId: string, ownerId: string): Promise<string> {
    await this.weddings.assertOwned(weddingId, ownerId);
    return weddingId;
  }

  /**
   * Checks a guest in by QR code or by id. A guest who already arrived is returned as is
   * (`alreadyCheckedIn`), so a double scan never counts twice.
   */
  async checkIn(weddingId: string, actor: CheckinActor, input: CheckinInput, now = new Date()): Promise<CheckinResultResponse> {
    await this.plans.assertFeature(weddingId, 'checkin');
    let guest: GuestForCheckin | undefined;
    let method: CheckinMethod;
    if (input.code) {
      const code = checkinCodeFromScan(input.code);
      guest = code ? await this.repo.findGuestByCode(code) : undefined;
      // A code of another wedding is treated exactly like an unknown one.
      if (!guest || guest.weddingId !== weddingId) throw new NotFoundException(QR_UNKNOWN);
      method = 'qr';
    } else {
      guest = UUID.test(input.guestId ?? '') ? await this.repo.findGuestInWedding(weddingId, input.guestId!) : undefined;
      if (!guest) throw new NotFoundException('Tamu tidak ditemukan');
      method = 'search';
    }

    const inserted = guest.checkin
      ? false
      : await this.repo.insertCheckin({
          guestId: guest.id,
          weddingId,
          pax: input.pax ?? defaultPax(guest),
          method,
          checkedInAt: scanTime(input.checkedInAt, now),
          souvenirQty: await this.autoSouvenir(weddingId),
          clientRef: input.clientRef ?? null,
          ...actorColumns(actor),
        });
    const result = await this.result(weddingId, guest.id, !inserted);
    if (inserted) this.events.publish(weddingId, { type: 'created', checkin: result.checkin, summary: result.summary });
    return result;
  }

  async walkIn(weddingId: string, actor: CheckinActor, input: WalkInInput, now = new Date()): Promise<CheckinResultResponse> {
    await this.plans.assertFeature(weddingId, 'checkin');
    // The offline queue may resend a walk-in whose first attempt did arrive: apply it once.
    const before = input.clientRef ? await this.repo.findGuestIdByClientRef(input.clientRef) : undefined;
    if (before && before.weddingId === weddingId) return this.result(weddingId, before.guestId, true);
    if ((await this.repo.countGuests(weddingId)) >= GUEST_LIMITS.maxGuests) {
      throw new UnprocessableEntityException(`Daftar tamu sudah penuh (${GUEST_LIMITS.maxGuests}).`);
    }
    const guest = () => ({
      weddingId,
      name: input.name,
      groupName: input.groupName,
      maxPax: input.pax,
      token: generateGuestToken(),
      checkinCode: generateCheckinCode(),
    });
    const checkin = {
      pax: input.pax,
      method: 'walk_in' as const,
      checkedInAt: scanTime(input.checkedInAt, now),
      souvenirQty: await this.autoSouvenir(weddingId),
      clientRef: input.clientRef ?? null,
      ...actorColumns(actor),
    };
    let created;
    try {
      created = await this.repo.createWalkIn(guest(), checkin);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      created = await this.repo.createWalkIn(guest(), checkin);
    }
    const result = await this.result(weddingId, created.id, false);
    this.events.publish(weddingId, { type: 'created', checkin: result.checkin, summary: result.summary });
    return result;
  }

  /** Desk corrections: head count, souvenirs, envelopes, gift note. */
  async update(weddingId: string, guestId: string, patch: CheckinUpdateInput): Promise<CheckinResultResponse> {
    await this.existing(weddingId, guestId);
    await this.repo.updateCheckin(guestId, patch);
    const result = await this.result(weddingId, guestId, false);
    this.events.publish(weddingId, { type: 'updated', checkin: result.checkin, summary: result.summary });
    return result;
  }

  async undo(weddingId: string, guestId: string): Promise<void> {
    await this.existing(weddingId, guestId);
    await this.repo.deleteCheckin(guestId);
    this.events.publish(weddingId, { type: 'deleted', guestId, summary: await this.summary(weddingId) });
  }

  // ------------------------------------------------------------------ public pass

  async pass(code: string): Promise<CheckinPassDto> {
    const normalized = checkinCodeFromScan(code);
    const guest = normalized && CHECKIN_CODE.test(normalized) ? await this.repo.findGuestByCode(normalized) : undefined;
    if (!guest) throw new NotFoundException('QR undangan tidak ditemukan.');
    const info = await this.weddings.getInfoById(guest.weddingId);
    return {
      guestName: guest.name,
      maxPax: guest.maxPax,
      wedding: toWeddingDto(info),
      checkedInAt: guest.checkin?.checkedInAt.toISOString() ?? null,
    };
  }

  // ------------------------------------------------------------------ helpers

  /** One souvenir at check-in when the couple turned souvenirs on with automatic handing. */
  private async autoSouvenir(weddingId: string): Promise<number> {
    const s = await this.repo.findSettings(weddingId);
    return s?.souvenirEnabled && s.souvenirAuto ? 1 : 0;
  }

  private async existing(weddingId: string, guestId: string): Promise<CheckinRow> {
    const row = UUID.test(guestId) ? await this.repo.findCheckin(weddingId, guestId) : undefined;
    if (!row) throw new NotFoundException('Tamu ini belum tercatat hadir.');
    return row;
  }

  private async result(weddingId: string, guestId: string, alreadyCheckedIn: boolean): Promise<CheckinResultResponse> {
    const [row, summary] = await Promise.all([this.repo.findCheckin(weddingId, guestId), this.summary(weddingId)]);
    if (!row) throw new ForbiddenException('Check-in gagal disimpan. Coba lagi.');
    return { checkin: toCheckinDto(row), alreadyCheckedIn, summary };
  }
}

/** RSVP'd attendees bring the number they confirmed; everyone else counts as one until corrected. */
function defaultPax(guest: GuestForCheckin): number {
  const pax = guest.rsvp?.status === 'attending' ? guest.rsvp.pax : 1;
  return Math.min(CHECKIN_LIMITS.maxPax, Math.max(1, pax));
}

/** The device's scan time when plausible (a queued scan may be hours old), otherwise now. */
export function scanTime(sent: string | undefined, now: Date): Date {
  const t = sent ? new Date(sent) : null;
  if (!t || Number.isNaN(t.getTime())) return now;
  const delta = t.getTime() - now.getTime();
  return delta > CHECKIN_LIMITS.futureSkewMs || -delta > CHECKIN_LIMITS.pastWindowMs ? now : t;
}

/**
 * End of the chosen day (or the day after the last event, or 30 days from now without events) in
 * the wedding's time zone.
 */
export function accessExpiry(info: Pick<PublicWeddingInfo, 'events' | 'timezone'>, validUntil: string | undefined, now: Date): Date {
  const offset = WEDDING_TIMEZONES[info.timezone as WeddingTimezone]?.offset ?? '+07:00';
  const endOfDay = (date: string) => new Date(`${date}T23:59:59${offset}`);
  if (validUntil) return endOfDay(validUntil);
  const last = info.events.map((e) => e.date).sort().at(-1);
  return last ? new Date(endOfDay(last).getTime() + DAY_MS) : new Date(now.getTime() + 30 * DAY_MS);
}

function toSettingsDto(s: CheckinSettingsRecord | undefined): CheckinSettingsDto {
  return {
    souvenirEnabled: s?.souvenirEnabled ?? false,
    souvenirAuto: s?.souvenirAuto ?? true,
    souvenirStock: s?.souvenirStock ?? null,
    angpaoEnabled: s?.angpaoEnabled ?? false,
    welcomeText: s?.welcomeText ?? null,
    screenActive: !!s?.screenTokenHash,
  };
}

function actorColumns(actor: CheckinActor) {
  return actor.kind === 'usher' ? { usherAccessId: actor.access.id } : { checkedInBy: actor.userId };
}

function toAccessDto(a: UsherAccessRecord, now: Date): UsherAccessDto {
  return {
    id: a.id,
    label: a.label,
    expiresAt: a.expiresAt.toISOString(),
    revokedAt: a.revokedAt?.toISOString() ?? null,
    lastUsedAt: a.lastUsedAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    active: !a.revokedAt && a.expiresAt > now,
  };
}

function toWeddingDto(info: PublicWeddingInfo): UsherWeddingDto {
  return { title: info.title, slug: info.slug, groom: info.couple.groom.nickname, bride: info.couple.bride.nickname };
}

function toCheckinDto(r: CheckinRow): CheckinDto {
  return {
    guestId: r.guestId,
    guestName: r.guest.name,
    groupName: r.guest.groupName,
    maxPax: r.guest.maxPax,
    rsvp: r.rsvp && { status: r.rsvp.status as RsvpStatus, pax: r.rsvp.pax },
    pax: r.pax,
    method: r.method,
    checkedInAt: r.checkedInAt.toISOString(),
    souvenirQty: r.souvenirQty,
    angpaoQty: r.angpaoQty,
    giftNote: r.giftNote,
    by: r.checkedInBy ? COUPLE_LABEL : r.usherLabel,
  };
}

function toUsherGuestDto(g: GuestForCheckin): UsherGuestDto {
  return {
    id: g.id,
    name: g.name,
    groupName: g.groupName,
    maxPax: g.maxPax,
    rsvp: g.rsvp && { status: g.rsvp.status as RsvpStatus, pax: g.rsvp.pax },
    checkin: g.checkin && { pax: g.checkin.pax, checkedInAt: g.checkin.checkedInAt.toISOString() },
  };
}

