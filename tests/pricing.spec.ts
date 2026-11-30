import { expect, test } from "@playwright/test";
import { nightsBetween, quote, stayNights, validateRoom, validateStay, nextOpenDate, type StayInput } from "../src/lib/pricing";
import { bookingQuery, parseBookingQuery } from "../src/lib/url-state";

const TODAY = "2026-11-29";
const base: StayInput = { checkIn: "2027-05-12", checkOut: "2027-05-16", adults: 2, children: 0, roomId: "sea-suite", board: "room", extras: [] };
const codes = (i: Partial<StayInput>) => validateStay({ ...base, ...i }, TODAY).map((e) => e.code);

test.describe("validation", () => {
  test("accepts a valid shoulder-season stay", () => {
    expect(codes({})).toEqual([]);
  });
  test("requires both dates", () => {
    expect(codes({ checkIn: "", checkOut: "" })).toEqual(["checkInRequired", "checkOutRequired"]);
  });
  test("rejects malformed and impossible dates", () => {
    expect(codes({ checkIn: "2027-02-30" })).toContain("invalidDate");
  });
  test("rejects arrival in the past", () => {
    expect(codes({ checkIn: "2026-06-01", checkOut: "2026-06-05" })).toContain("checkInPast");
  });
  test("rejects departure on or before arrival", () => {
    expect(codes({ checkOut: "2027-05-12" })).toEqual(["checkOutBeforeCheckIn"]);
    expect(codes({ checkOut: "2027-05-10" })).toEqual(["checkOutBeforeCheckIn"]);
  });
  test("rejects stays over 21 nights", () => {
    expect(codes({ checkOut: "2027-06-03" })).toEqual(["tooLong"]);
  });
  test("rejects nights outside the April–October season", () => {
    expect(codes({ checkIn: "2027-10-30", checkOut: "2027-11-02" })).toEqual(["outOfSeason"]);
    expect(codes({ checkIn: "2027-03-29", checkOut: "2027-04-02" })).toEqual(["outOfSeason"]);
  });
  test("requires 3 nights when a stay touches July or August", () => {
    expect(codes({ checkIn: "2027-07-10", checkOut: "2027-07-12" })).toEqual(["peakMinNights"]);
    expect(codes({ checkIn: "2027-06-30", checkOut: "2027-07-02" })).toEqual(["peakMinNights"]);
    expect(codes({ checkIn: "2027-07-10", checkOut: "2027-07-13" })).toEqual([]);
  });
  test("rejects bookings more than 18 months ahead", () => {
    expect(codes({ checkIn: "2028-06-01", checkOut: "2028-06-04" })).toContain("tooFarAhead");
  });
  test("guest limits", () => {
    expect(codes({ adults: 0 })).toContain("adultsRange");
    expect(codes({ adults: 7 })).toContain("adultsRange");
    expect(codes({ children: 5 })).toContain("childrenRange");
    expect(codes({ adults: 4, children: 3 })).toContain("tooManyGuests");
  });
  test("room capacity", () => {
    expect(validateRoom({ roomId: "terrace-room", adults: 3, children: 0 }).map((e) => e.code)).toEqual(["roomCapacity"]);
    expect(validateRoom({ roomId: "sea-suite", adults: 2, children: 2 }).map((e) => e.code)).toEqual(["roomCapacity"]);
    expect(validateRoom({ roomId: "cliff-suite", adults: 3, children: 1 })).toEqual([]);
    expect(validateRoom({ roomId: "villa-calvessa", adults: 6, children: 0 })).toEqual([]);
    expect(validateRoom({ roomId: null, adults: 2, children: 0 }).map((e) => e.code)).toEqual(["roomRequired"]);
  });
});

test.describe("pricing", () => {
  test("nights and seasons", () => {
    expect(nightsBetween("2027-05-30", "2027-06-02")).toBe(3);
    expect(stayNights("2027-05-30", "2027-06-02").map((n) => n.season)).toEqual(["shoulder", "shoulder", "high"]);
  });
  test("simple stay: 4 shoulder nights in the Sea Suite, room only", () => {
    const q = quote(base, TODAY)!;
    expect(q.accommodation).toBe(4 * 640);
    expect(q.levy).toBe(2 * 4 * 3.5);
    expect(q.total).toBe(2560 + 28);
  });
  test("mixed seasons, extra guests, half board and extras", () => {
    const q = quote(
      { checkIn: "2027-06-29", checkOut: "2027-07-03", adults: 3, children: 1, roomId: "cliff-suite", board: "half", extras: ["sail", "transfer", "spa"] },
      TODAY,
    )!;
    // 2 high-season nights (29, 30 June) + 2 peak nights (1, 2 July)
    expect(q.seasonGroups).toEqual([
      { season: "high", nights: 2, rate: 1150, amount: 2300 },
      { season: "peak", nights: 2, rate: 1380, amount: 2760 },
    ]);
    expect(q.extraGuests).toBe(4 * (1 * 140 + 1 * 70));
    expect(q.board).toBe(4 * (3 * 95 + 1 * 45));
    expect(q.extrasTotal).toBe(4 * 95 + 240 + 3 * 150);
    expect(q.levy).toBe(3 * 4 * 3.5);
    expect(q.total).toBe(2300 + 2760 + 840 + 1320 + 1070 + 42);
  });
  test("one adult with a child: the child fills the second included place", () => {
    const q = quote({ ...base, adults: 1, children: 1 }, TODAY)!;
    expect(q.extraGuests).toBe(0);
  });
  test("levy is capped at 7 nights", () => {
    const q = quote({ ...base, checkIn: "2027-05-01", checkOut: "2027-05-11" }, TODAY)!;
    expect(q.levy).toBe(2 * 7 * 3.5);
  });
  test("no quote for invalid input", () => {
    expect(quote({ ...base, roomId: "terrace-room", adults: 3 }, TODAY)).toBeNull();
    expect(quote({ ...base, checkOut: "2027-05-11" }, TODAY)).toBeNull();
  });
  test("next open date", () => {
    expect(nextOpenDate("2026-11-29")).toBe("2027-04-01");
    expect(nextOpenDate("2027-02-10")).toBe("2027-04-01");
    expect(nextOpenDate("2027-06-10")).toBe("2027-06-10");
  });
});

test.describe("url state", () => {
  test("round-trips and sanitises", () => {
    const s = { ...base, step: 3 as const, children: 1, board: "half" as const, extras: ["sail" as const], offer: "autumn-table" as const };
    expect(parseBookingQuery(bookingQuery(s))).toEqual(s);
    const junk = parseBookingQuery("?in=nope&room=penthouse&a=99&x=sail,hack&step=9&board=all");
    expect(junk.checkIn).toBe("");
    expect(junk.roomId).toBeNull();
    expect(junk.adults).toBe(9);
    expect(junk.extras).toEqual(["sail"]);
    expect(junk.step).toBe(4);
    expect(junk.board).toBe("breakfast");
    expect(junk.offer).toBeNull();
    expect(parseBookingQuery("?offer=free-stay").offer).toBeNull();
  });
});

test.describe("offers", () => {
  test("seven nights, pay six: every seventh spring night is free", () => {
    const q = quote({ ...base, checkIn: "2027-05-03", checkOut: "2027-05-10", board: "breakfast", offer: "slow-spring" }, TODAY)!;
    expect(q.offer).toEqual({ id: "slow-spring", reasons: [], discount: 640 });
    expect(q.subtotal).toBe(7 * 640 + 7 * 2 * 35 + 2 * 7 * 3.5);
    expect(q.total).toBe(q.subtotal - 640);
    // 14 nights → two free nights
    const q2 = quote({ ...base, checkIn: "2027-04-10", checkOut: "2027-04-24", offer: "slow-spring" }, TODAY)!;
    expect(q2.offer?.discount).toBe(2 * 640);
  });
  test("seven nights, pay six does not apply outside April–May or under 7 nights", () => {
    const june = quote({ ...base, checkIn: "2027-05-28", checkOut: "2027-06-04", offer: "slow-spring" }, TODAY)!;
    expect(june.offer?.reasons).toEqual(["months"]);
    expect(june.offer?.discount).toBe(0);
    expect(june.total).toBe(june.subtotal);
    const short = quote({ ...base, offer: "slow-spring" }, TODAY)!;
    expect(short.offer?.reasons).toEqual(["minNights"]);
  });
  test("autumn table: half board at the breakfast price", () => {
    const i = { ...base, checkIn: "2027-09-27", checkOut: "2027-10-01", roomId: "terrace-room" as const, adults: 2, children: 1, board: "half" as const, offer: "autumn-table" as const };
    const q = quote(i, TODAY)!;
    expect(q.offer?.discount).toBe(4 * (2 * 60 + 1 * 27));
    expect(quote({ ...i, board: "breakfast" }, TODAY)!.offer?.reasons).toEqual(["board"]);
  });
  test("arrive by sea: transfer included for Cliff Suite and Villa stays of 4+ nights", () => {
    const i = { ...base, checkIn: "2027-06-14", checkOut: "2027-06-18", roomId: "cliff-suite" as const, extras: ["transfer" as const], offer: "arrive-by-sea" as const };
    expect(quote(i, TODAY)!.offer?.discount).toBe(240);
    expect(quote({ ...i, extras: [] }, TODAY)!.offer?.reasons).toEqual(["transfer"]);
    expect(quote({ ...i, roomId: "sea-suite" }, TODAY)!.offer?.reasons).toEqual(["room"]);
    expect(quote({ ...i, checkOut: "2027-06-16" }, TODAY)!.offer?.reasons).toEqual(["minNights"]);
  });
  test("no offer means no offer line and total equals subtotal", () => {
    const q = quote(base, TODAY)!;
    expect(q.offer).toBeNull();
    expect(q.total).toBe(q.subtotal);
  });
});
