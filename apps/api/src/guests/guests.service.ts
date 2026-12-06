import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type GuestDto,
  type GuestInput,
  type GuestListResponse,
  GUEST_LIMITS,
  type PublicGuestDto,
  RSVP_LABELS,
  type RsvpDto,
  type RsvpInput,
  type RsvpStatus,
} from '@wedding/types';
import { isUniqueViolation } from '../database/errors';
import type { RsvpRecord } from '../database/schema';
import { DesignsService } from '../designs/designs.service';
import { WeddingsService } from '../weddings/weddings.service';
import { GUEST_TOKEN, generateCheckinCode, generateGuestToken } from './guest-token';
import { GuestsRepository, type GuestWithRsvp } from './guests.repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_NOT_FOUND = 'Link undangan tidak dikenal. Pastikan link yang kamu buka lengkap.';

@Injectable()
export class GuestsService {
  constructor(
    private readonly repo: GuestsRepository,
    private readonly weddings: WeddingsService,
    private readonly designs: DesignsService,
  ) {}

  // ------------------------------------------------------------------ couple

  async list(weddingId: string, ownerId: string): Promise<GuestListResponse> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const [rows, stats] = await Promise.all([this.repo.listByWedding(weddingId), this.repo.stats(weddingId)]);
    return { guests: rows.map(toGuestDto), stats };
  }

  async create(weddingId: string, ownerId: string, inputs: GuestInput[]): Promise<GuestDto[]> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const existing = await this.repo.count(weddingId);
    if (existing + inputs.length > GUEST_LIMITS.maxGuests) {
      throw new UnprocessableEntityException(
        `Maksimal ${GUEST_LIMITS.maxGuests} tamu per undangan (sekarang ${existing}).`,
      );
    }
    const rows = () => inputs.map((g) => ({ weddingId, ...g, token: generateGuestToken(), checkinCode: generateCheckinCode() }));
    let created;
    try {
      created = await this.repo.createMany(rows());
    } catch (err) {
      // A token or code collision is astronomically unlikely; one retry with fresh ones is plenty.
      if (!isUniqueViolation(err, 'guests_token_unique') && !isUniqueViolation(err, 'guests_checkin_code_unique')) throw err;
      created = await this.repo.createMany(rows());
    }
    return created.map((g) => toGuestDto({ ...g, rsvp: null, checkin: null }));
  }

  async update(weddingId: string, ownerId: string, guestId: string, input: GuestInput): Promise<GuestDto> {
    const guest = await this.ownedGuest(weddingId, ownerId, guestId);
    if (guest.rsvp?.status === 'attending' && guest.rsvp.pax > input.maxPax) {
      throw new BadRequestException(`Tamu ini sudah konfirmasi ${guest.rsvp.pax} orang; jatah tidak bisa lebih kecil.`);
    }
    await this.repo.update(guest.id, input);
    return toGuestDto((await this.repo.findInWedding(weddingId, guest.id))!);
  }

  async remove(weddingId: string, ownerId: string, guestId: string): Promise<void> {
    const guest = await this.ownedGuest(weddingId, ownerId, guestId);
    await this.repo.delete(guest.id);
  }

  // ------------------------------------------------------------------ guests (personal link)

  async getPublic(slug: string, token: string): Promise<PublicGuestDto> {
    const guest = await this.guestByLink(slug, token);
    return {
      name: guest.name,
      groupName: guest.groupName,
      maxPax: guest.maxPax,
      rsvp: guest.rsvp && toRsvpDto(guest.rsvp),
      checkinCode: guest.checkinCode,
    };
  }

  /** Sent by the invitation page after it loaded in a browser (link previews never call it). */
  async markOpened(slug: string, token: string): Promise<void> {
    const guest = await this.guestByLink(slug, token);
    await this.repo.markOpened(guest.id);
  }

  async answer(slug: string, token: string, input: RsvpInput): Promise<RsvpDto> {
    const guest = await this.guestByLink(slug, token, 'write');
    const widget = await this.designs.findVisibleWidget(guest.weddingId, 'rsvp');
    if (!widget) {
      throw new ForbiddenException('Konfirmasi kehadiran belum dibuka di undangan ini.');
    }
    if (input.status === 'maybe' && !widget.allowMaybe) {
      throw new BadRequestException(`Pilih ${RSVP_LABELS.attending} atau ${RSVP_LABELS.not_attending}.`);
    }
    let pax = input.pax;
    if (input.status === 'attending') {
      if (!widget.askPax) pax = guest.maxPax;
      if (pax > guest.maxPax) {
        throw new BadRequestException(`Undangan ini untuk maksimal ${guest.maxPax} orang.`);
      }
    }
    return toRsvpDto(await this.repo.upsertRsvp(guest.id, { status: input.status, pax, note: input.note }));
  }

  // ------------------------------------------------------------------ helpers

  private async guestByLink(slug: string, token: string, purpose: 'read' | 'write' = 'read'): Promise<GuestWithRsvp> {
    const { weddingId } = await this.weddings.getPublished(slug, purpose);
    const guest = GUEST_TOKEN.test(token) ? await this.repo.findByToken(token) : undefined;
    // A token of another wedding is treated exactly like an unknown one.
    if (!guest || guest.weddingId !== weddingId) {
      throw new NotFoundException(LINK_NOT_FOUND);
    }
    return guest;
  }

  private async ownedGuest(weddingId: string, ownerId: string, guestId: string): Promise<GuestWithRsvp> {
    await this.weddings.assertOwned(weddingId, ownerId);
    const guest = UUID.test(guestId) ? await this.repo.findInWedding(weddingId, guestId) : undefined;
    if (!guest) throw new NotFoundException('Tamu tidak ditemukan');
    return guest;
  }
}

function toRsvpDto(r: RsvpRecord): RsvpDto {
  return { status: r.status as RsvpStatus, pax: r.pax, note: r.note, updatedAt: r.updatedAt.toISOString() };
}

function toGuestDto(g: GuestWithRsvp): GuestDto {
  return {
    id: g.id,
    name: g.name,
    phone: g.phone,
    groupName: g.groupName,
    maxPax: g.maxPax,
    token: g.token,
    openedAt: g.openedAt?.toISOString() ?? null,
    openCount: g.openCount,
    rsvp: g.rsvp && toRsvpDto(g.rsvp),
    checkedInAt: g.checkin?.checkedInAt.toISOString() ?? null,
    checkinCode: g.checkinCode,
    createdAt: g.createdAt.toISOString(),
  };
}
