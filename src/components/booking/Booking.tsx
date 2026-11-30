"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDate, formatEUR, guestsLabel, nightsLabel, t, type Dict, type Locale, type PagesDict } from "@/i18n";
import { BOARD_IDS, EXTRA_IDS, LIMITS, ROOMS, getRoom, type ExtraId, type RoomId } from "@/lib/rooms";
import { addDays, localToday, nextOpenDate, quote, roomFits, validateRoom, validateStay, type StayError } from "@/lib/pricing";
import { DEFAULT_STATE, bookingQuery, parseBookingQuery, type BookingState, type Step } from "@/lib/url-state";
import { IYC_URL } from "@/lib/site";
import type { ImageName } from "@/generated/images";
import { Picture } from "../Picture";
import { Icon } from "../Icons";
import { Summary } from "./Summary";

interface Props {
  locale: Locale;
  copy: Dict["booking"];
  rooms: Dict["rooms"];
  offers: PagesDict["offers"];
}

function refCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `AEL-DEMO-${s}`;
}

export function Booking({ locale, copy, rooms, offers }: Props) {
  const [state, setState] = useState<BookingState>(DEFAULT_STATE);
  const [today, setToday] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);
  const [attempted, setAttempted] = useState<Record<number, boolean>>({});
  const [done, setDone] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const focusOnStep = useRef(false);
  /** set when a step change should create a browser history entry (Back/Forward walk the steps) */
  const pushNext = useRef(false);

  // Restore from the URL on the client (static export: no server-side query access), and again
  // whenever the visitor uses the browser's Back/Forward buttons between steps.
  useEffect(() => {
    const restore = (fromHistory: boolean) => {
      const parsed = parseBookingQuery(window.location.search);
      const td = localToday();
      let step = parsed.step;
      if (step > 1 && validateStay(parsed, td).length) step = 1;
      if (step > 2 && validateRoom(parsed).length) step = 2;
      setToday(td);
      setState({ ...parsed, step });
      if (step !== parsed.step && parsed.step > 1) setAttempted({ [step]: true });
      if (fromHistory) {
        setDone(null);
        focusOnStep.current = true;
      }
      setHydrated(true);
    };
    restore(false);
    const onPop = () => restore(true);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Mirror state into the URL so it survives reloads, sharing and language switches.
  // Step changes push a history entry; edits within a step replace the current one.
  useEffect(() => {
    if (!hydrated) return;
    const url = `${window.location.pathname}${bookingQuery(state)}`;
    const push = pushNext.current;
    pushNext.current = false;
    if (url === `${window.location.pathname}${window.location.search}`) return;
    if (push) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }, [state, hydrated]);

  // Move focus to the step heading after a visitor-initiated step change (never on page load).
  useEffect(() => {
    if (!focusOnStep.current) return;
    focusOnStep.current = false;
    headingRef.current?.focus();
  }, [state.step, done]);

  const stayErrors = useMemo(() => (today ? validateStay(state, today) : []), [state, today]);
  const roomErrors = useMemo(() => validateRoom(state), [state]);
  const q = useMemo(() => (today ? quote(state, today) : null), [state, today]);

  const update = (patch: Partial<BookingState>) => setState((s) => ({ ...s, ...patch }));
  const go = (step: Step) => {
    focusOnStep.current = true;
    pushNext.current = step !== state.step;
    update({ step });
  };

  const showStayErrors = attempted[1] || (state.checkIn !== "" && state.checkOut !== "");
  const visibleStayErrors = useMemo(
    () => (showStayErrors ? stayErrors.filter((e) => attempted[1] || !e.code.endsWith("Required")) : []),
    [showStayErrors, stayErrors, attempted],
  );
  const fieldError = (field: StayError["field"]) => visibleStayErrors.find((e) => e.field === field);

  const next = () => {
    if (state.step === 1) {
      setAttempted((a) => ({ ...a, 1: true }));
      if (stayErrors.length) {
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }
      // If the chosen suite no longer fits the party, ask again.
      if (state.roomId && !roomFits(state.roomId, state.adults, state.children)) update({ roomId: null });
      go(2);
    } else if (state.step === 2) {
      setAttempted((a) => ({ ...a, 2: true }));
      if (roomErrors.length) {
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }
      go(3);
    } else if (state.step === 3) go(4);
  };

  const reset = () => {
    setState({ ...DEFAULT_STATE });
    setAttempted({});
    setDone(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const suggestion = useMemo(() => {
    if (!today) return null;
    const relevant = visibleStayErrors.some((e) => ["outOfSeason", "checkInPast", "tooFarAhead"].includes(e.code));
    if (!relevant) return null;
    const open = nextOpenDate(today);
    // a quiet mid-May week in the next open season
    const year = Number(open.slice(0, 4)) + (open > `${open.slice(0, 4)}-05-12` ? 1 : 0);
    const start = `${year}-05-12`;
    return { in: start, out: addDays(start, 4) };
  }, [visibleStayErrors, today]);

  const steps = copy.steps;
  const maxReachable: Step = stayErrors.length ? 1 : roomErrors.length ? 2 : 4;

  if (done) {
    return (
      <div className="booking container">
        <section className="booking__confirm" aria-labelledby="confirm-title">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 id="confirm-title" ref={headingRef} tabIndex={-1} className="section-title">
            {copy.confirmTitle}
          </h1>
          <p className="section-lede">{copy.confirmBody}</p>
          <p className="booking__ref">
            {copy.confirmRef}: <strong dir="ltr">{done}</strong>
          </p>
          {q && (
            <p>
              {copy.total}: <strong>{formatEUR(q.total, locale)}</strong>
            </p>
          )}
          <div className="booking__actions">
            <button type="button" className="btn btn--solid" onClick={reset}>
              {copy.confirmAgain}
            </button>
            <a className="btn btn--outline" href={`/${locale}/`}>
              {copy.confirmHome}
            </a>
            <a className="btn btn--outline" href={IYC_URL} target="_blank" rel="noopener">
              {copy.confirmIyc}
            </a>
          </div>
        </section>
      </div>
    );
  }

  const errorsFor = state.step === 1 ? visibleStayErrors : state.step === 2 && attempted[2] ? roomErrors : [];
  const room = getRoom(state.roomId);

  return (
    <div className="booking container" data-hydrated={hydrated ? "true" : "false"}>
      <header className="booking__head">
        <p className="eyebrow">{copy.eyebrow}</p>
        <h1 className="section-title">{copy.title}</h1>
        <p className="section-lede">{copy.lede}</p>
      </header>

      <nav aria-label={copy.progressLabel} className="stepper">
        <ol>
          {steps.map((label, i) => {
            const n = (i + 1) as Step;
            const current = state.step === n;
            const reachable = n <= maxReachable && n !== state.step;
            return (
              <li key={label} data-current={current ? "true" : "false"} data-complete={n < state.step ? "true" : "false"}>
                {reachable ? (
                  <button type="button" onClick={() => go(n)}>
                    <span className="stepper__num">{n}</span> {label}
                  </button>
                ) : (
                  <span aria-current={current ? "step" : undefined}>
                    <span className="stepper__num">{n}</span> {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="booking__layout">
        <form
          className="booking__form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (state.step === 4) {
              focusOnStep.current = true;
              setDone(refCode());
            }
            else next();
          }}
        >
          <h2 className="booking__step-title" ref={headingRef} tabIndex={-1}>
            <span className="booking__step-of">{t(copy.stepOf, { i: state.step, n: 4 })}</span>
            {state.step === 1 ? steps[0] : state.step === 2 ? copy.roomStepTitle : state.step === 3 ? copy.extrasTitle : copy.reviewTitle}
          </h2>

          {errorsFor.length > 0 && (
            <div className="error-summary" role="alert" tabIndex={-1} ref={errorRef}>
              <p className="error-summary__title">{copy.errorsTitle}</p>
              <ul>
                {errorsFor.map((e) => (
                  <li key={e.code}>
                    <a href={`#field-${e.field}`}>{copy.errors[e.code]}</a>
                  </li>
                ))}
              </ul>
              {suggestion && (
                <button type="button" className="btn btn--small btn--outline" onClick={() => update({ checkIn: suggestion.in, checkOut: suggestion.out })}>
                  {t(copy.suggest, { date: `${formatDate(suggestion.in, locale, { day: "numeric", month: "short" })} – ${formatDate(suggestion.out, locale, { day: "numeric", month: "short", year: "numeric" })}` })}
                </button>
              )}
            </div>
          )}

          {state.offer && q?.offer && state.step > 1 && (
            <div className={`offer-notice${q.offer.reasons.length ? "" : " offer-notice--ok"}`} role="status">
              {q.offer.reasons.length ? (
                <>
                  <p>{t(copy.offerNotApplied, { name: offers.items[state.offer].name })}</p>
                  <ul>
                    {q.offer.reasons.map((r) => (
                      <li key={r}>{copy.offerReasons[r]}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>{t(copy.offerApplied, { name: offers.items[state.offer].name })}</p>
              )}
              <button type="button" className="link-btn" onClick={() => update({ offer: null })}>
                {copy.removeOffer}
              </button>
            </div>
          )}

          {state.step === 1 && (
            <div className="booking__fields">
              <div className="field-row">
                <div className={`field ${fieldError("checkIn") ? "field--error" : ""}`}>
                  <label htmlFor="field-checkIn">{copy.arrival}</label>
                  <input
                    id="field-checkIn"
                    type="date"
                    value={state.checkIn}
                    min={today ? nextOpenDate(today) : undefined}
                    aria-invalid={!!fieldError("checkIn")}
                    aria-describedby={`season-hint${fieldError("checkIn") ? " err-checkIn" : ""}`}
                    onChange={(e) => {
                      const v = e.target.value;
                      update({ checkIn: v, checkOut: state.checkOut && state.checkOut > v ? state.checkOut : v ? addDays(v, 3) : state.checkOut });
                    }}
                  />
                  {fieldError("checkIn") && (
                    <p className="field__error" id="err-checkIn">
                      {copy.errors[fieldError("checkIn")!.code]}
                    </p>
                  )}
                </div>
                <div className={`field ${fieldError("checkOut") ? "field--error" : ""}`}>
                  <label htmlFor="field-checkOut">{copy.departure}</label>
                  <input
                    id="field-checkOut"
                    type="date"
                    value={state.checkOut}
                    min={state.checkIn ? addDays(state.checkIn, 1) : undefined}
                    aria-invalid={!!fieldError("checkOut")}
                    aria-describedby={`season-hint${fieldError("checkOut") ? " err-checkOut" : ""}`}
                    onChange={(e) => update({ checkOut: e.target.value })}
                  />
                  {fieldError("checkOut") && (
                    <p className="field__error" id="err-checkOut">
                      {copy.errors[fieldError("checkOut")!.code]}
                    </p>
                  )}
                </div>
              </div>
              <p className="field__hint" id="season-hint">
                {copy.seasonHint}
                {state.checkIn && state.checkOut && !stayErrors.some((e) => e.field === "checkIn" || e.field === "checkOut") && (
                  <strong className="field__nights"> · {nightsLabel(q?.nights ?? Math.max(0, (Date.parse(state.checkOut) - Date.parse(state.checkIn)) / 864e5), locale)}</strong>
                )}
              </p>
              <div className="field-row">
                <Stepper
                  id="field-adults"
                  label={copy.adults}
                  hint={copy.adultsHint}
                  value={state.adults}
                  min={LIMITS.minAdults}
                  max={Math.min(LIMITS.maxAdults, LIMITS.maxGuests - state.children)}
                  onChange={(v) => update({ adults: v })}
                  incLabel={t(copy.increase, { field: copy.adults })}
                  decLabel={t(copy.decrease, { field: copy.adults })}
                  error={fieldError("adults") ? copy.errors[fieldError("adults")!.code] : undefined}
                />
                <Stepper
                  id="field-children"
                  label={copy.children}
                  hint={copy.childrenHint}
                  value={state.children}
                  min={0}
                  max={Math.min(LIMITS.maxChildren, LIMITS.maxGuests - state.adults)}
                  onChange={(v) => update({ children: v })}
                  incLabel={t(copy.increase, { field: copy.children })}
                  decLabel={t(copy.decrease, { field: copy.children })}
                  error={fieldError("children") ? copy.errors[fieldError("children")!.code] : undefined}
                />
              </div>
            </div>
          )}

          {state.step === 2 && (
            <div className="booking__fields">
              <fieldset className="room-choice" id="field-room">
                <legend className="visually-hidden">{copy.roomStepTitle}</legend>
                <p className="field__hint">{t(copy.roomFor, { guests: guestsLabel(state.adults, state.children, locale) })}</p>
                {ROOMS.map((r) => {
                  const fits = roomFits(r.id, state.adults, state.children);
                  const rq = fits && today ? quote({ ...state, roomId: r.id, board: "room", extras: [] }, today) : null;
                  const c = rooms.items[r.id];
                  const checked = state.roomId === r.id;
                  return (
                    <label key={r.id} className="room-option" data-checked={checked ? "true" : "false"} data-disabled={!fits ? "true" : "false"}>
                      <input
                        type="radio"
                        name="room"
                        value={r.id}
                        checked={checked}
                        disabled={!fits}
                        onChange={() => update({ roomId: r.id as RoomId })}
                        aria-describedby={`room-meta-${r.id}`}
                      />
                      <span className="room-option__media" aria-hidden="true">
                        <Picture name={r.image as ImageName} alt="" sizes="160px" />
                      </span>
                      <span className="room-option__body">
                        <span className="room-option__name">{c.name}</span>
                        <span className="room-option__meta" id={`room-meta-${r.id}`}>
                          <bdi>{r.sizeM2} m²</bdi> · {t(rooms.sleepsValue, { guests: r.maxGuests, adults: r.maxAdults })}
                          {!fits && <span className="room-option__warn"> — {t(copy.tooSmall, { max: r.maxGuests })}</span>}
                        </span>
                        <span className="room-option__price">
                          {rq ? t(copy.perNightFrom, { price: formatEUR(Math.round(rq.accommodation / rq.nights), locale) }) : fits ? "" : ""}
                          <span className="room-option__inv">{t(copy.sampleLeft, { n: r.sampleInventory })}</span>
                        </span>
                      </span>
                      <span className="room-option__state" aria-hidden="true">
                        {checked ? copy.selected : fits ? copy.choose : ""}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              <fieldset className="board-choice">
                <legend>{copy.boardTitle}</legend>
                {BOARD_IDS.map((b) => (
                  <label key={b} className="choice" data-checked={state.board === b ? "true" : "false"}>
                    <input type="radio" name="board" value={b} checked={state.board === b} onChange={() => update({ board: b })} />
                    <span>
                      <span className="choice__name">{copy.boards[b].name}</span>
                      <span className="choice__detail">{copy.boards[b].detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </div>
          )}

          {state.step === 3 && (
            <fieldset className="booking__fields extras-choice">
              <legend className="field__hint">{copy.extrasLede}</legend>
              {EXTRA_IDS.map((x) => {
                const on = state.extras.includes(x);
                return (
                  <label key={x} className="choice" data-checked={on ? "true" : "false"}>
                    <input
                      type="checkbox"
                      name="extras"
                      value={x}
                      checked={on}
                      onChange={() => update({ extras: on ? state.extras.filter((e) => e !== x) : ([...state.extras, x] as ExtraId[]) })}
                    />
                    <span>
                      <span className="choice__name">{copy.extras[x].name}</span>
                      <span className="choice__detail">{copy.extras[x].detail}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {state.step === 4 && (
            <div className="booking__fields">
              <dl className="review">
                <div>
                  <dt>{copy.reviewDates}</dt>
                  <dd>
                    {state.checkIn && state.checkOut && (
                      <>
                        {formatDate(state.checkIn, locale)} → {formatDate(state.checkOut, locale)} ({nightsLabel(q?.nights ?? 0, locale)})
                      </>
                    )}
                  </dd>
                  <dd>
                    <button type="button" className="link-btn" onClick={() => go(1)}>
                      {copy.edit} <span className="visually-hidden">{copy.reviewDates}</span>
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>{copy.reviewGuests}</dt>
                  <dd>{guestsLabel(state.adults, state.children, locale)}</dd>
                  <dd>
                    <button type="button" className="link-btn" onClick={() => go(1)}>
                      {copy.edit} <span className="visually-hidden">{copy.reviewGuests}</span>
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>{copy.reviewSuite}</dt>
                  <dd>{room ? rooms.items[room.id].name : copy.none}</dd>
                  <dd>
                    <button type="button" className="link-btn" onClick={() => go(2)}>
                      {copy.edit} <span className="visually-hidden">{copy.reviewSuite}</span>
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>{copy.reviewDining}</dt>
                  <dd>{copy.boards[state.board].name}</dd>
                </div>
                {state.offer && (
                  <div>
                    <dt>{copy.reviewOffer}</dt>
                    <dd>{offers.items[state.offer].name}</dd>
                  </div>
                )}
                <div>
                  <dt>{copy.reviewExtras}</dt>
                  <dd>{state.extras.length ? state.extras.map((x) => copy.extras[x].name).join(" · ") : copy.none}</dd>
                  <dd>
                    <button type="button" className="link-btn" onClick={() => go(3)}>
                      {copy.edit} <span className="visually-hidden">{copy.reviewExtras}</span>
                    </button>
                  </dd>
                </div>
              </dl>
              <p className="field__hint">{copy.submitNote}</p>
            </div>
          )}

          <div className="booking__actions">
            {state.step > 1 && (
              <button type="button" className="btn btn--outline" onClick={() => go((state.step - 1) as Step)}>
                <Icon name="arrow" size={18} className="flip-ltr" /> {copy.back}
              </button>
            )}
            <button type="submit" className="btn btn--solid">
              {state.step === 4 ? copy.submit : copy.continue}
              {state.step < 4 && <Icon name="arrow" size={18} className="flip-rtl" />}
            </button>
            <button type="button" className="btn btn--text" onClick={reset}>
              {copy.reset}
            </button>
          </div>
        </form>

        <Summary
          locale={locale}
          copy={copy}
          roomName={room ? rooms.items[room.id].name : null}
          roomHref={room ? `/${locale}/rooms/${room.id}/` : null}
          offerName={state.offer ? offers.items[state.offer].name : null}
          state={state}
          quote={q}
        />
      </div>
    </div>
  );
}

function Stepper(props: {
  id: string;
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  incLabel: string;
  decLabel: string;
  error?: string;
}) {
  const { id, label, hint, value, min, max, onChange, incLabel, decLabel, error } = props;
  return (
    <div className={`field stepper-field ${error ? "field--error" : ""}`} role="group" aria-labelledby={`${id}-label`} id={id}>
      <span className="label" id={`${id}-label`}>
        {label} <span className="field__sub">{hint}</span>
      </span>
      <div className="stepper-field__controls">
        <button type="button" className="icon-btn" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={decLabel}>
          <Icon name="minus" size={18} />
        </button>
        <output aria-live="polite" aria-labelledby={`${id}-label`} className="stepper-field__value">
          {value}
        </output>
        <button type="button" className="icon-btn" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={incLabel}>
          <Icon name="plus" size={18} />
        </button>
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
