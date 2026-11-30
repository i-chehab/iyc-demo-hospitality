# Aelvora — design notes

## Concept

A fictional cliffside retreat on an invented Mediterranean island, Calvessa. The site sells an
atmosphere — lime, stone, water, slow hours — and then shows that the practical part (dates, guests,
suites, price) can be just as calm and transparent. Audience: hotels, resorts and travel businesses
evaluating what a cinematic hospitality site and booking journey could feel like.

Distinct from a villa listing: the story is a *place* (terraces, one long table, a pool that meets the
horizon) told through a day, rather than a property spec sheet.

## Visual language

* **Palette** — limewash paper `#f3eee6`, ink `#1c2629`, sea `#1f3a44`, terracotta accent `#a3492b`
  (text variant `#8f3e22` for contrast), night `#0f1b22`. Dark "night" bands (narrative, footer, CTA)
  alternate with paper sections like day and evening.
* **Type** — Cormorant Garamond for display (editorial, slightly literary), Manrope for UI/body.
  Arabic uses Amiri (Naskh, calligraphic but readable at display sizes) and IBM Plex Sans Arabic for UI.
  Letter-spacing and uppercase are disabled for Arabic, line-height is increased.
* **Imagery** — four procedural CGI stills with one coherent light direction and palette: pool terrace
  (day and blue hour from the same camera), a suite interior, the pergola table. Everything else is an
  art-directed crop of those four. Every image is labelled CGI.
* **Shape** — rounded 14 px image corners, hairline rules, pill buttons, generous whitespace.

## Structure (home)

1. Bilingual concept disclosure (always visible) and header with language switch.
2. Hero — day/night render cross-fade, accessible light switch (native radio group), GET quick-booking
   form that works without JavaScript.
3. Intro — the house, three fictional facts.
4. Scroll narrative "A day at Aelvora" — pinned frame cross-fading between renders on desktop; stacked
   image+text on narrow screens.
5. Suites & villa — four categories with size, capacity, bed, view, illustrative "from" rate and sample
   inventory.
6. Explore the terrace — lazy three.js maquette (contour-layer model), five places, rotate/zoom/reset
   buttons, shared day/night switch; SVG site plan when WebGL is missing or fails.
7. Amenities, curated experiences, the (fictional) island with an illustrative map.
8. Gallery with an accessible `<dialog>` lightbox (arrow keys follow reading direction, swipe).
9. Booking CTA and the IYC band (only external link: https://iyc.global/).

## Booking simulation (`/[locale]/stay/`)

Four steps: dates & guests → suite (+ dining) → extras → review → simulated confirmation.

Rules (all illustrative, `src/lib/rooms.ts`): season 1 April – 31 October; 1–21 nights; 3-night minimum
when a stay touches July/August; arrival not in the past and ≤ 540 days ahead; 1–6 adults, 0–4 children,
≤ 6 guests; per-room capacity. Rates vary by season (shoulder / high / peak), two guests included, extra
adult €140 and child €70 per night, board and extras priced per night/person/booking, island levy
€3.50 per adult per night capped at 7 nights. Pure functions in `src/lib/pricing.ts`, unit tested.

State lives in the URL (`?in=&out=&a=&c=&room=&board=&x=&step=`), so reloads, sharing and language
switches keep the configuration; malformed values are sanitised. Invalid deep links fall back to the
first invalid step with errors shown. Errors appear in a focusable summary plus inline messages;
focus moves to each step heading; the total is announced politely (debounced). On phones the price
breakdown is a bottom sheet with a disclosure button.

## Accessibility & internationalisation

* Semantic landmarks, skip link, one `h1` per page, labelled controls, native radios/checkboxes,
  `aria-pressed` hotspot buttons, `aria-current="step"`, live regions for totals and viewer counter.
* RTL via `dir="rtl"` and CSS logical properties; directional icons flip; arrow keys in the lightbox
  follow reading direction; SVG maps keep LTR geometry with Arabic labels.
* Arabic uses Latin digits for prices and dates (consistent with native date inputs); Arabic plural
  forms are handled for nights and guests.
* `prefers-reduced-motion` removes transitions, smooth scrolling, camera tweens.
* Touch: the 3D canvas and lightbox use `touch-action: pan-y`, so vertical swipes always scroll the page;
  only horizontal drags rotate/swipe. The mouse wheel is never captured.

## Performance decisions

* Static export; no server, no external requests (fonts self-hosted).
* three.js is dynamically imported only when the Explore section is within ~400 px of the viewport and
  WebGL exists; renders on demand (no idle loop), DPR capped at 1.75, everything disposed on unmount.
* Hero uses the day render with `fetchpriority=high`; the night render is deferred until after load or
  until the visitor switches. AVIF → WebP → JPEG with responsive `srcset` and a portrait crop for tall
  screens; blurred 24 px placeholders double as the fallback when an image fails.

## v2 — from one-page showcase to a full resort website

The resort experience now leads; the 3D maquette is a secondary page.

* **Information architecture** — Home, Rooms & Suites (listing + four detail pages), Dining, Spa,
  Experiences, Offers, Gallery, The Island (about/location), FAQ, Explore in 3D, Book. Primary nav in the
  bar on wide screens (≥1241 px), everything in a scrollable drawer below that; `aria-current="page"` on
  the active section; breadcrumbs on every inner page; footer grouped Stay / Discover / Plan.
* **Page anatomy** — inner pages open with an editorial image hero (scrim, breadcrumbs, eyebrow, title,
  lede); content then alternates paper and sand bands. Image + text "features" reuse one component, so
  rhythm stays consistent without repeating identical blocks.
* **Discovery → booking** — every commercial page ends in a real deep link into the booking flow:
  room cards and room pages preselect the room (`?room=`), the room page has its own GET date form that
  opens the suite step with the room selected, dining links preselect half board, spa/experience cards
  add the matching extra (`?x=`), and offers open the review step with the offer applied (`?offer=`).
* **Offers** (`src/lib/offers.ts`) have machine-checked eligibility (minimum nights, months, board, room,
  required extra) and a deterministic discount. The summary shows subtotal, the offer line and total; if
  an offer does not apply, the booking flow says exactly why and charges no discount. Removing it is one
  click. Unit-tested.
* **Booking history** — step changes push a history entry and edits within a step replace it, so the
  browser's Back/Forward walk the steps; the URL remains the single source of truth.
* **Day / blue hour** — the hero switch is labelled "Blue hour" (not "Night") because the matching render
  is blue-hour light. The choice is remembered and shared with the 3D page.
* **Imagery** — six new CGI renders from the same procedural generator (Terrace Room terrace, Cliff Suite
  plunge pool, villa at blue hour, sea-cave spa, jetty, plus blue-hour variants of the suite and dining
  table) so each room and section has its own pictures. They remain CGI; see `IMAGE_BRIEFS.md`.
