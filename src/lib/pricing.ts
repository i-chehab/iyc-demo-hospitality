/**
 * Pure validation + indicative pricing for the simulated booking flow.
 * Dates are ISO calendar dates (YYYY-MM-DD) handled in UTC so results never
 * depend on the visitor's time zone.
 */
import {
  BASE_OCCUPANCY,
  BOARD,
  EXTRAS,
  EXTRA_ADULT_PER_NIGHT,
  EXTRA_CHILD_PER_NIGHT,
  LEVY_MAX_NIGHTS,
  LEVY_PER_ADULT_NIGHT,
  LIMITS,
  getRoom,
  seasonForMonth,
  type BoardId,
  type ExtraId,
  type RoomId,
  type Season,
} from "./rooms";
import { offerDiscount, offerReasons, type OfferId, type OfferReason } from "./offers";

export interface StayInput {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomId?: RoomId | null;
  board: BoardId;
  extras: ExtraId[];
  /** optional illustrative offer code (see offers.ts) */
  offer?: OfferId | null;
}

export type StayErrorCode =
  | "checkInRequired"
  | "checkOutRequired"
  | "invalidDate"
  | "checkInPast"
  | "tooFarAhead"
  | "checkOutBeforeCheckIn"
  | "tooLong"
  | "outOfSeason"
  | "peakMinNights"
  | "adultsRange"
  | "childrenRange"
  | "tooManyGuests"
  | "roomRequired"
  | "roomCapacity";

export interface StayError {
  code: StayErrorCode;
  field: "checkIn" | "checkOut" | "adults" | "children" | "room";
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;

export function parseISODate(s: string | null | undefined): Date | null {
  if (!s || !ISO.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  return toISODate(new Date(d.getTime() + days * DAY));
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = parseISODate(checkIn);
  const b = parseISODate(checkOut);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

/** Each night of the stay, identified by the calendar date the night starts on. */
export function stayNights(checkIn: string, checkOut: string): { date: string; season: Season | null }[] {
  const n = nightsBetween(checkIn, checkOut);
  const start = parseISODate(checkIn);
  if (!start || n <= 0 || n > 366) return [];
  const out: { date: string; season: Season | null }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(start.getTime() + i * DAY);
    out.push({ date: toISODate(d), season: seasonForMonth(d.getUTCMonth()) });
  }
  return out;
}

/** Validates dates and party size. `today` is an ISO date (visitor's local calendar date). */
export function validateStay(input: Omit<StayInput, "board" | "extras">, today: string): StayError[] {
  const errors: StayError[] = [];
  const { checkIn, checkOut, adults, children } = input;

  if (!Number.isInteger(adults) || adults < LIMITS.minAdults || adults > LIMITS.maxAdults) {
    errors.push({ code: "adultsRange", field: "adults" });
  }
  if (!Number.isInteger(children) || children < 0 || children > LIMITS.maxChildren) {
    errors.push({ code: "childrenRange", field: "children" });
  }
  if (adults + children > LIMITS.maxGuests) errors.push({ code: "tooManyGuests", field: "children" });

  if (!checkIn) errors.push({ code: "checkInRequired", field: "checkIn" });
  if (!checkOut) errors.push({ code: "checkOutRequired", field: "checkOut" });
  if (!checkIn || !checkOut) return errors;

  const a = parseISODate(checkIn);
  const b = parseISODate(checkOut);
  const t = parseISODate(today);
  if (!a) errors.push({ code: "invalidDate", field: "checkIn" });
  if (!b) errors.push({ code: "invalidDate", field: "checkOut" });
  if (!a || !b || !t) return errors;

  if (a.getTime() < t.getTime()) errors.push({ code: "checkInPast", field: "checkIn" });
  else if ((a.getTime() - t.getTime()) / DAY > LIMITS.maxDaysAhead) errors.push({ code: "tooFarAhead", field: "checkIn" });

  const n = nightsBetween(checkIn, checkOut);
  if (n < 1) {
    errors.push({ code: "checkOutBeforeCheckIn", field: "checkOut" });
    return errors;
  }
  if (n > LIMITS.maxNights) {
    errors.push({ code: "tooLong", field: "checkOut" });
    return errors;
  }
  const nights = stayNights(checkIn, checkOut);
  if (nights.some((x) => x.season === null)) {
    errors.push({ code: "outOfSeason", field: nights[0].season === null ? "checkIn" : "checkOut" });
  } else if (nights.some((x) => x.season === "peak") && n < LIMITS.peakMinNights) {
    errors.push({ code: "peakMinNights", field: "checkOut" });
  }
  return errors;
}

export function roomFits(roomId: RoomId, adults: number, children: number): boolean {
  const room = getRoom(roomId);
  if (!room) return false;
  return adults <= room.maxAdults && adults + children <= room.maxGuests;
}

export function validateRoom(input: Pick<StayInput, "roomId" | "adults" | "children">): StayError[] {
  if (!input.roomId || !getRoom(input.roomId)) return [{ code: "roomRequired", field: "room" }];
  if (!roomFits(input.roomId, input.adults, input.children)) return [{ code: "roomCapacity", field: "room" }];
  return [];
}

export interface QuoteLine {
  key: string;
  amount: number;
  /** values for the label template */
  vars?: Record<string, string | number>;
}

export interface Quote {
  nights: number;
  seasonGroups: { season: Season; nights: number; rate: number; amount: number }[];
  accommodation: number;
  extraGuests: number;
  extraAdults: number;
  extraChildren: number;
  board: number;
  extras: { id: ExtraId; amount: number; units: number }[];
  extrasTotal: number;
  levy: number;
  /** selected offer, whether it applies and its discount (0 when it does not apply) */
  offer: { id: OfferId; discount: number; reasons: OfferReason[] } | null;
  /** total before the offer discount */
  subtotal: number;
  total: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Returns null when the stay or room is not valid enough to price. */
export function quote(input: StayInput, today: string): Quote | null {
  if (validateStay(input, today).length) return null;
  if (!input.roomId) return null;
  const room = getRoom(input.roomId);
  if (!room || !roomFits(room.id, input.adults, input.children)) return null;

  const nights = stayNights(input.checkIn, input.checkOut);
  const order: Season[] = ["shoulder", "high", "peak"];
  const seasonGroups = order
    .map((season) => {
      const count = nights.filter((n) => n.season === season).length;
      return { season, nights: count, rate: room.rates[season], amount: count * room.rates[season] };
    })
    .filter((g) => g.nights > 0);
  const accommodation = seasonGroups.reduce((s, g) => s + g.amount, 0);

  const n = nights.length;
  const extraAdults = Math.max(0, input.adults - BASE_OCCUPANCY);
  const freeSlots = Math.max(0, BASE_OCCUPANCY - input.adults);
  const extraChildren = Math.max(0, input.children - freeSlots);
  const extraGuests = n * (extraAdults * EXTRA_ADULT_PER_NIGHT + extraChildren * EXTRA_CHILD_PER_NIGHT);

  const b = BOARD[input.board] ?? BOARD.room;
  const board = n * (input.adults * b.adult + input.children * b.child);

  const extras = [...new Set(input.extras)]
    .filter((id): id is ExtraId => id in EXTRAS)
    .map((id) => {
      const e = EXTRAS[id];
      const units = e.per === "booking" ? 1 : e.per === "adult" ? input.adults : input.adults + input.children;
      return { id, units, amount: units * e.amount };
    });
  const extrasTotal = extras.reduce((s, e) => s + e.amount, 0);

  const levy = round2(input.adults * Math.min(n, LEVY_MAX_NIGHTS) * LEVY_PER_ADULT_NIGHT);
  const subtotal = round2(accommodation + extraGuests + board + extrasTotal + levy);

  let offer: Quote["offer"] = null;
  if (input.offer) {
    const oi = { nights, adults: input.adults, children: input.children, roomId: room.id, board: input.board, extras: input.extras };
    offer = { id: input.offer, reasons: offerReasons(input.offer, oi), discount: offerDiscount(input.offer, oi) };
  }
  const total = round2(subtotal - (offer?.discount ?? 0));

  return { nights: n, seasonGroups, accommodation, extraGuests, extraAdults, extraChildren, board, extras, extrasTotal, levy, offer, subtotal, total };
}

/** Today's date in the visitor's local calendar, as ISO. */
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** First open-season date on or after `today` (used for helpful suggestions). */
export function nextOpenDate(today: string): string {
  const t = parseISODate(today);
  if (!t) return today;
  const m = t.getUTCMonth();
  if (seasonForMonth(m)) return today;
  const year = m > LIMITS.closeMonth ? t.getUTCFullYear() + 1 : t.getUTCFullYear();
  return `${year}-${String(LIMITS.openMonth + 1).padStart(2, "0")}-01`;
}
