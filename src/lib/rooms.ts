/**
 * Synthetic room catalogue for the fictional Aelvora retreat.
 * Every number here is illustrative — there is no real inventory or rate plan.
 */

export type Season = "shoulder" | "high" | "peak";
export type RoomId = "terrace-room" | "sea-suite" | "cliff-suite" | "villa-calvessa";
export type BoardId = "room" | "breakfast" | "half";
export type ExtraId = "transfer" | "sail" | "spa" | "dinner";

export interface Room {
  id: RoomId;
  sizeM2: number;
  /** maximum adults (13+) */
  maxAdults: number;
  /** maximum total guests including children */
  maxGuests: number;
  /** nightly rate in EUR for two guests, by season */
  rates: Record<Season, number>;
  /** illustrative count of this room type */
  sampleInventory: number;
  image: string;
}

export const ROOMS: readonly Room[] = [
  {
    id: "terrace-room",
    sizeM2: 32,
    maxAdults: 2,
    maxGuests: 3,
    rates: { shoulder: 420, high: 560, peak: 690 },
    sampleInventory: 10,
    image: "card-terrace-room",
  },
  {
    id: "sea-suite",
    sizeM2: 48,
    maxAdults: 2,
    maxGuests: 3,
    rates: { shoulder: 640, high: 820, peak: 980 },
    sampleInventory: 8,
    image: "room-sea-suite",
  },
  {
    id: "cliff-suite",
    sizeM2: 64,
    maxAdults: 3,
    maxGuests: 4,
    rates: { shoulder: 890, high: 1150, peak: 1380 },
    sampleInventory: 4,
    image: "card-cliff-suite",
  },
  {
    id: "villa-calvessa",
    sizeM2: 140,
    maxAdults: 6,
    maxGuests: 6,
    rates: { shoulder: 1900, high: 2400, peak: 2900 },
    sampleInventory: 1,
    image: "card-villa",
  },
] as const;

export const ROOM_IDS = ROOMS.map((r) => r.id);

export function getRoom(id: string | null | undefined): Room | undefined {
  return ROOMS.find((r) => r.id === id);
}

/** Base occupancy included in the nightly rate. */
export const BASE_OCCUPANCY = 2;
export const EXTRA_ADULT_PER_NIGHT = 140;
export const EXTRA_CHILD_PER_NIGHT = 70;

export const BOARD: Record<BoardId, { adult: number; child: number }> = {
  room: { adult: 0, child: 0 },
  breakfast: { adult: 35, child: 18 },
  half: { adult: 95, child: 45 },
};
export const BOARD_IDS: BoardId[] = ["room", "breakfast", "half"];

export const EXTRAS: Record<ExtraId, { amount: number; per: "booking" | "guest" | "adult" }> = {
  transfer: { amount: 240, per: "booking" },
  sail: { amount: 95, per: "guest" },
  spa: { amount: 150, per: "adult" },
  dinner: { amount: 280, per: "booking" },
};
export const EXTRA_IDS: ExtraId[] = ["transfer", "sail", "spa", "dinner"];

/** Illustrative island levy per adult per night, charged for at most LEVY_MAX_NIGHTS nights. */
export const LEVY_PER_ADULT_NIGHT = 3.5;
export const LEVY_MAX_NIGHTS = 7;

export const LIMITS = {
  minAdults: 1,
  maxAdults: 6,
  maxChildren: 4,
  maxGuests: 6,
  maxNights: 21,
  peakMinNights: 3,
  maxDaysAhead: 540,
  /** season opens 1 April (month index 3) and closes after 31 October (month index 9) */
  openMonth: 3,
  closeMonth: 9,
} as const;

/** Month (0-11) → season; null when the retreat is closed. */
export function seasonForMonth(month: number): Season | null {
  if (month < LIMITS.openMonth || month > LIMITS.closeMonth) return null;
  if (month === 6 || month === 7) return "peak";
  if (month === 5 || month === 8) return "high";
  return "shoulder";
}
