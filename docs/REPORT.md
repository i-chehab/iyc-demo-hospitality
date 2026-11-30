# Aelvora — delivery report (v2: multi-page website)

IYC concept demo D06 (luxury hospitality). Fictional resort on an invented island; all imagery is CGI;
booking is a simulation. Branch `claude/intelligent-clarke-m4g58k`, built on the verified baseline
`6d91f7c` (v1, one-page showcase). No merge to main, no PR, no deployment.

## What changed from v1

| v1 (baseline) | v2 (this branch) |
|---|---|
| One long home page + booking page | 15 routes × 2 languages = 30 pages + gateway + bilingual 404 |
| Rooms as four cards linking to the booking flow | Rooms listing with comparison table; a page per room with gallery, facts, amenities, seasonal rate table and its own date form |
| 3D maquette in the middle of the home page | Secondary `/explore/` page (home no longer loads three.js) |
| Anchor-link navigation | Real routes, active nav state, breadcrumbs, grouped footer, mobile drawer |
| — | Dining, Spa, Experiences, Offers, Gallery (filterable), The Island (about/location), FAQ |
| Booking: Back button left the page | Step changes create history entries; Back/Forward walk the steps |
| — | Three illustrative offers with machine-checked terms and an itemised discount |
| Day / "Night" switch | Day / "Blue hour" switch (the render is blue hour, not darkness) |
| 4 CGI renders + crops | 11 CGI renders + crops (7 new: Terrace Room terrace, Cliff Suite plunge pool, villa at blue hour, sea-cave spa, jetty, suite and dining table at blue hour) |

Preserved from v1: the multistep booking flow and every rule (season 1 Apr–31 Oct, 1–21 nights, 3-night
minimum touching July/August, ≤540 days ahead, guest limits and per-room capacity, board and extras,
island levy cap, itemised totals, URL persistence, reset, simulated confirmation, error summary and
focus management), the three.js maquette with lazy loading, keyboard/touch controls, reduced motion,
disposal and SVG site-plan fallback, the language gateway, `noindex`, the bilingual concept disclosure and
the single external CTA to https://iyc.global/.

## Routes (each under `/en/` and `/ar/`)

`/` · `/rooms/` · `/rooms/terrace-room/` · `/rooms/sea-suite/` · `/rooms/cliff-suite/` ·
`/rooms/villa-calvessa/` · `/dining/` · `/spa/` · `/experiences/` · `/offers/` · `/gallery/` ·
`/explore/` · `/island/` · `/faq/` · `/stay/`. Root `/` is the language gateway; unknown URLs get
`404.html` (bilingual).

Discovery → booking deep links: room cards/pages `?room=`, room-page date form → suite step with the room
selected, dining `?board=half`, spa/experiences `?x=spa|sail|transfer|dinner`, offers
`?…&offer=…&step=4` (review with the discount itemised).

## Verification (all run in this session, Chromium only)

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass (no dependency changes) |
| `pnpm lint` | 0 errors, 0 warnings |
| `pnpm typecheck` | pass |
| `pnpm build` | pass — 30 locale pages + gateway + 404 exported to `out/` |
| `pnpm test` (Playwright 1.63) | **81 passed, 0 failed, 0 skipped**: `unit` 24, `desktop` 46, `mobile` 10 (Pixel 7 emulation), `no-webgl` 1 |

New coverage in v2 (`tests/journeys.spec.ts`, `tests/pricing.spec.ts`): every route in both languages loads
directly with status 200, one `h1`, correct `lang`/`dir`, title, canonical and hreflang, `noindex`,
disclosure, breadcrumbs and no console errors (desktop and mobile); active nav state on each section; every
primary nav link navigates; breadcrumbs navigate up; language switch on a room page keeps the room; home →
rooms → Sea Suite → rate table → date form → booking with the room preselected and the exact total
(€2,868); room-card "Choose this suite" preselects; all three offers (−€640 → €4,379; −€480 → €2,548;
−€240 → €4,908), removing an offer, an ineligible offer explaining why with no discount (€6,279), switching
room invalidating an offer; browser Back/Forward across booking steps with state intact; extras deep links
from experiences and spa; gallery filters and lightbox following the filter; room gallery; FAQ disclosure;
Arabic room page with isolated prices; mobile drawer navigation; no horizontal overflow at 320, 375 and
412 px on nine inner pages plus the open Arabic drawer; home page never creates a WebGL canvas; offer unit
tests (eligibility reasons, discounts, two free nights in 14, no-offer equality). Existing v1 tests were
updated for the new structure (day/blue-hour label, explore on its own page, mobile menu items, larger
link crawl — 4 → 30 pages, >150 internal URLs and assets resolved).

## Measurements (`node scripts/measure.mjs` and a Chromium run against `pnpm start`)

| Item | Measured |
|---|---|
| Initial JS, `/en/` (9 scripts incl. framework) | 587.6 KB raw · **181.9 KB gzip** · 157.5 KB brotli (v1: 182.3 KB gzip — unchanged) |
| Initial JS, other pages | 172.1–183.9 KB gzip (`/en/rooms/` lowest, `/en/stay/` highest) |
| Deferred three.js chunk (only on `/explore/`) | 552.8 KB raw · 137.8 KB gzip · 113.0 KB brotli |
| CSS | 11.0 KB gzip (v1: 8.6 KB) |
| First load, desktop 1440 | `/en/` 22 requests, images 99 KB · `/en/rooms/sea-suite/` 59 KB · `/en/spa/` 63 KB |
| First load, Pixel 7 emulation | `/en/` images 94 KB · `/en/rooms/sea-suite/` 52 KB · `/en/spa/` 78 KB |
| Production images | 216 files (AVIF 1.24 MB, WebP 1.64 MB, JPEG 2.99 MB on disk; a visitor loads one format/size per image) |
| Whole static export | 12.6 MB |
| v2 render times (CPU, 3–4 threads, 1920×1080, 96 spp) | terrace 325 s · plunge 281 s · spa 544 s · jetty 255 s (re-render 154 s) · dining-night 298 s · suite-night 475 s · villa 219 s |
| Image pipeline (10 new outputs, AVIF effort 6) | 4 min 11 s |

The local server does not compress; gzip/brotli figures are computed from the built files. No GPU,
real-device, real-network or Lighthouse claims are made.

## Visual inspection

One consolidated pass over desktop and mobile captures. Fixed: room-gallery strip and rate table caused
horizontal overflow on phones (grid min-width), duplicated title/lede on the home rooms section, weak
breadcrumb contrast over bright heroes on phones, the FAQ hero using a small crop (upscaled), and a jetty
render where a parasol canopy read as a floating slab (re-rendered without it).

Screenshots (`docs/screenshots/`, regenerate with `node scripts/screenshots.mjs` while `pnpm start` runs):
01–02 home hero day / blue hour · 03 home rooms + dining · 04 rooms listing · 05 room detail hero ·
06 room rates + booking panel · 07 dining · 08 spa · 09 offers · 10 gallery filtered · 11 3D explore ·
12 no-WebGL plan · 13 booking review with offer · 14 Arabic home · 15 Arabic room detail ·
16 mobile experiences · 17 Arabic mobile menu · 18 Arabic mobile booking summary.

## Assets and provenance

All images are original procedural CGI from `scripts/blender/aelvora.py` (bpy 5.3.0 wheel, CPU Cycles, no
image textures, HDRIs, scans or downloaded models). Details in `ASSET_LICENSES.md`. Two image-generation
connectors were present in this environment (Higgsfield, Figma `generate_image`); both are credit-consuming
paid services, so — per the no-paid-assets rule — they were not used. No third-party photos were
downloaded.

## Readiness

* **Functional readiness: yes** for a concept demo — complete bilingual navigation and journeys,
  booking simulation with verified arithmetic, tests green.
* **Visual / publication readiness: no.** The imagery is coherent, labelled CGI that reads as
  architectural visualisation, not photography; the brief's photo-like requirement is not met. The villa
  image re-uses the Cliff Suite terrace set from the opposite side. `docs/IMAGE_BRIEFS.md` gives exact
  briefs for replacements. Publication would also need owner approval to lift `noindex` and to set
  `NEXT_PUBLIC_SITE_URL`.

## Limitations

* Chromium only (the only browser in the container); Firefox/Safari untested. Mobile is device emulation.
* WebGL is software-rendered (SwiftShader) here; nothing is claimed about GPU performance.
* Native date inputs follow the browser's locale format, not the page language.
* Screen-reader behaviour checked structurally (names, roles, live regions, focus), not with a real
  screen reader.
* Arabic copy was written for this demo without review by a native editor.
* Offer terms, rates, travel times and facilities are invented and illustrative.
* Room galleries have two or three images each; detail shots (brief #10) were not produced.

## Commands

```bash
git fetch origin claude/intelligent-clarke-m4g58k && git checkout claude/intelligent-clarke-m4g58k
pnpm install --frozen-lockfile
pnpm build && pnpm start          # http://localhost:4176
pnpm lint && pnpm typecheck && pnpm test
```
