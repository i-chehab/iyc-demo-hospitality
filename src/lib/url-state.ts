import { BOARD_IDS, EXTRA_IDS, ROOM_IDS, type BoardId, type ExtraId, type RoomId } from "./rooms";
import type { StayInput } from "./pricing";
import { isOfferId } from "./offers";

export type Step = 1 | 2 | 3 | 4;

export interface BookingState extends StayInput {
  step: Step;
}

export const DEFAULT_STATE: BookingState = {
  checkIn: "",
  checkOut: "",
  adults: 2,
  children: 0,
  roomId: null,
  board: "breakfast",
  extras: [],
  offer: null,
  step: 1,
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function int(v: string | null, fallback: number, min: number, max: number): number {
  if (v === null || v === "") return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

/** Parses booking state from a query string. Unknown or malformed values fall back to defaults. */
export function parseBookingQuery(search: string): BookingState {
  const q = new URLSearchParams(search);
  const room = q.get("room");
  const board = q.get("board");
  const extras = (q.get("x") ?? "")
    .split(",")
    .filter((x): x is ExtraId => (EXTRA_IDS as string[]).includes(x));
  const stepN = int(q.get("step"), 1, 1, 4) as Step;
  return {
    checkIn: ISO.test(q.get("in") ?? "") ? (q.get("in") as string) : "",
    checkOut: ISO.test(q.get("out") ?? "") ? (q.get("out") as string) : "",
    adults: int(q.get("a"), DEFAULT_STATE.adults, 0, 9),
    children: int(q.get("c"), DEFAULT_STATE.children, 0, 9),
    roomId: (ROOM_IDS as string[]).includes(room ?? "") ? (room as RoomId) : null,
    board: (BOARD_IDS as string[]).includes(board ?? "") ? (board as BoardId) : DEFAULT_STATE.board,
    extras: [...new Set(extras)],
    offer: isOfferId(q.get("offer")) ? (q.get("offer") as BookingState["offer"]) : null,
    step: stepN,
  };
}

export function bookingQuery(s: Partial<BookingState>): string {
  const q = new URLSearchParams();
  if (s.checkIn) q.set("in", s.checkIn);
  if (s.checkOut) q.set("out", s.checkOut);
  if (s.adults !== undefined && s.adults !== DEFAULT_STATE.adults) q.set("a", String(s.adults));
  if (s.children) q.set("c", String(s.children));
  if (s.roomId) q.set("room", s.roomId);
  if (s.board && s.board !== DEFAULT_STATE.board) q.set("board", s.board);
  if (s.extras && s.extras.length) q.set("x", s.extras.join(","));
  if (s.offer) q.set("offer", s.offer);
  if (s.step && s.step > 1) q.set("step", String(s.step));
  const str = q.toString();
  return str ? `?${str}` : "";
}
