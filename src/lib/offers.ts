/**
 * Illustrative seasonal offers for the fictional Aelvora retreat.
 * Each offer has explicit, machine-checked eligibility rules and a deterministic discount, so the
 * booking simulation can show exactly why an offer does or does not apply. Nothing here is a real
 * promotion; terms are invented for the concept demo.
 */
import { BOARD, EXTRAS, getRoom, type RoomId } from "./rooms";

export type OfferId = "slow-spring" | "autumn-table" | "arrive-by-sea";
export const OFFER_IDS: OfferId[] = ["slow-spring", "autumn-table", "arrive-by-sea"];

/** Reasons an offer does not apply; each has copy in both languages. */
export type OfferReason = "minNights" | "months" | "board" | "room" | "transfer";

export interface OfferInput {
  nights: { date: string }[];
  adults: number;
  children: number;
  roomId: RoomId;
  board: string;
  extras: string[];
}

export interface OfferDef {
  id: OfferId;
  minNights: number;
  /** months (0-11) every night must fall in */
  months: number[];
  board?: "half";
  rooms?: RoomId[];
  requiresTransfer?: boolean;
  /** ready-made booking query for the offer's call to action */
  sampleQuery: string;
  image: string;
}

export const OFFERS: Record<OfferId, OfferDef> = {
  "slow-spring": {
    id: "slow-spring",
    minNights: 7,
    months: [3, 4],
    sampleQuery: "?in=2027-05-03&out=2027-05-10&room=sea-suite&offer=slow-spring",
    image: "suite",
  },
  "autumn-table": {
    id: "autumn-table",
    minNights: 3,
    months: [8, 9],
    board: "half",
    sampleQuery: "?in=2027-09-27&out=2027-10-01&room=terrace-room&board=half&offer=autumn-table",
    image: "dining-night",
  },
  "arrive-by-sea": {
    id: "arrive-by-sea",
    minNights: 4,
    months: [3, 4, 5, 6, 7, 8, 9],
    rooms: ["cliff-suite", "villa-calvessa"],
    requiresTransfer: true,
    sampleQuery: "?in=2027-06-14&out=2027-06-18&room=cliff-suite&x=transfer&offer=arrive-by-sea",
    image: "jetty",
  },
};

export function isOfferId(v: string | null | undefined): v is OfferId {
  return !!v && (OFFER_IDS as string[]).includes(v);
}

const month = (iso: string) => Number(iso.slice(5, 7)) - 1;

/** Returns the reasons an offer does not apply (empty = eligible). */
export function offerReasons(id: OfferId, s: OfferInput): OfferReason[] {
  const o = OFFERS[id];
  const r: OfferReason[] = [];
  if (s.nights.length < o.minNights) r.push("minNights");
  if (!s.nights.length || s.nights.some((n) => !o.months.includes(month(n.date)))) r.push("months");
  if (o.board && s.board !== o.board) r.push("board");
  if (o.rooms && !o.rooms.includes(s.roomId)) r.push("room");
  if (o.requiresTransfer && !s.extras.includes("transfer")) r.push("transfer");
  return r;
}

/** Discount in EUR for an eligible stay (0 when not eligible). */
export function offerDiscount(id: OfferId, s: OfferInput): number {
  if (offerReasons(id, s).length) return 0;
  const room = getRoom(s.roomId);
  if (!room) return 0;
  const n = s.nights.length;
  switch (id) {
    case "slow-spring":
      // every seventh night is complimentary; April and May are shoulder season
      return Math.floor(n / 7) * room.rates.shoulder;
    case "autumn-table":
      // half board charged at the breakfast rate
      return n * (s.adults * (BOARD.half.adult - BOARD.breakfast.adult) + s.children * (BOARD.half.child - BOARD.breakfast.child));
    case "arrive-by-sea":
      // the boat transfer is included
      return EXTRAS.transfer.amount;
  }
}
