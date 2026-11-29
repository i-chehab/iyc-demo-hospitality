# Aelvora — delivery report

IYC concept demo D06 (luxury hospitality). Fictional resort; all imagery CGI; booking is a simulation.
Branch: `claude/serene-cray-b5ig5g` (no merge to main, no deployment).

## What was delivered

* Bilingual static website (EN `/en/`, AR `/ar/` with RTL), language gateway at `/`.
* Home: hero with day/night switch over two renders from the same camera, quick-booking form,
  intro, pinned scroll narrative, four room categories, lazy three.js maquette with SVG fallback,
  amenities, curated experiences, fictional island map, gallery with lightbox, CTA, IYC band.
* Simulated booking (`/[locale]/stay/`): dates & guests → suite + dining → extras → review →
  simulated confirmation. Validation, capacity rules, seasonal pricing, URL state, reset.
* Procedural Blender scene generator + bounded render script; image pipeline; measurement and
  screenshot scripts; Playwright tests; README, DESIGN, ASSET_LICENSES.

## Environment checked first

| Item | Found |
|---|---|
| Node / pnpm | v22.23.5 / 10.28.0 |
| Browser | Chromium (pre-installed, Playwright 1.63 build); WebGL is software-rendered (SwiftShader) |
| Blender | No binary; `bpy==5.3.0` wheel from PyPI installed into a scratch venv and used headless (Cycles CPU, OpenImageDenoise) |
| GPU | None (CPU-only, 4 cores) |

## Verification (all run in this session)

| Check | Result |
|---|---|
| `pnpm lint` | 0 errors, 0 warnings |
| `pnpm typecheck` | pass |
| `pnpm build` | pass — 4 locale pages + gateway exported to `out/` |
| `pnpm test` (Playwright) | **52 passed, 0 failed, 0 skipped** across projects `unit`, `desktop` (1440×900), `mobile` (Pixel 7 emulation), `no-webgl` (Chromium launched with WebGL disabled) |

Covered by tests: pricing/validation unit tests (invalid & impossible dates, past, out-of-season,
peak minimum stay, >21 nights, >18 months, guest limits, room capacity, mixed-season price, levy cap,
URL-state round-trip and sanitising); EN/AR render with `lang`/`dir` and no console errors; metadata
(hreflang alternates, local OG image returns 200, noindex); gateway redirect; day/night via keyboard,
shared with the 3D section and persisted across reload; language switch keeps path/hash/query;
mobile menu + Escape + focus return; lightbox keyboard + focus return + touch swipe; accessible names
on all controls and `alt` on all images; no horizontal overflow at 320 px (EN/AR, home and booking);
reduced motion; every internal link/asset resolves (crawl of 4 pages); CTA → https://iyc.global/ with
`rel=noopener`; booking: date errors, suggestion fix, capacity disabling, 6-guest cap, exact price
breakdown, URL state + reload + EN→AR switch, reset, invalid deep link, full mobile flow to simulated
confirmation, Arabic flow; 3D lazy load + hotspots + controls; no-WebGL fallback with working controls.

Other checks: secret scan of tracked files (no keys/tokens/credentials); no forms post anywhere
(the only form is a GET hand-off to the local booking page); no external requests at runtime.

## Measurements (actual outputs, `node scripts/measure.mjs` + Chromium run against `pnpm start`)

| Item | Measured |
|---|---|
| Initial JS, `/en/` (9 scripts, framework included) | 589.8 KB raw · **182.3 KB gzip** · 157.8 KB brotli (target ≤ 250 KB compressed: met) |
| Initial JS, `/en/stay/` | 181.8 KB gzip |
| Deferred three.js chunk (not loaded until Explore nears viewport) | 552.8 KB raw · 137.8 KB gzip · 113.0 KB brotli |
| 3D model files | none (geometry generated at runtime) — 2.5 MB model budget not applicable |
| CSS | 8.6 KB gzip |
| HTML `/en/` · `/ar/` · `/en/stay/` | 42.9 · 45.0 · 7.9 KB gzip |
| First load `/en/`, desktop 1440 | 21 requests; images 121 KB, fonts 95 KB; three.js not requested |
| First load `/en/`, Pixel 7 emulation | 21 requests; images 155 KB (portrait crop) |
| LCP element (local, Chromium) | `hero-day-1600.avif` desktop, `hero-day-portrait-1152.avif` mobile; reported at ~180 ms on localhost. This is not a real-network or real-device figure |
| Production images | 114 files, 3.1 MB on disk (AVIF 621 KB, WebP 797 KB, JPEG 1.48 MB — each visitor loads one format/size per image) |
| Whole static export | 6.4 MB (`du -sh out`) incl. all image variants and fonts |
| Render times (CPU, 4 threads) | hero-day 2560×1440/112 spp **583 s**; hero-night **519 s**; suite 1920×1080/160 spp **761 s**; dining 1920×1080/112 spp **303 s**. Previews at 640 px/16 spp: 6–10 s each |
| Image pipeline | 4 min 27 s (AVIF effort 6 dominates) |

The local static server (`http-server`) does not compress responses, so byte counts observed in the
browser are uncompressed; the gzip/brotli figures above are computed from the built files. No GPU or
real-phone performance claims are made: WebGL here is software-rendered and mobile is emulation.

## Screenshots (`docs/screenshots/`)

| File | Shows |
|---|---|
| `01-en-desktop-hero-day.png` | EN hero, day render, quick booking |
| `02-en-desktop-hero-night.png` | EN hero, night render (`?light=night`) |
| `03-en-desktop-narrative.png` | pinned scroll narrative, dining chapter |
| `04-en-desktop-suites.png` | room categories |
| `05-en-desktop-explore-3d.png` | three.js maquette, Sea-cave spa selected |
| `06-en-desktop-explore-fallback-nowebgl.png` | SVG site-plan fallback with WebGL disabled |
| `07-en-desktop-booking-review.png` | booking review with mixed-season breakdown |
| `08-ar-desktop-hero.png` | Arabic RTL hero |
| `09-ar-desktop-booking-suite.png` | Arabic suite step, 4 adults: small suites disabled |
| `10-en-mobile-hero.png` | mobile hero (portrait crop) |
| `11-en-mobile-booking-errors.png` | out-of-season error summary on mobile |
| `12-ar-mobile-booking-summary.png` | Arabic mobile price bottom sheet expanded |
| `13-ar-mobile-gallery-lightbox.png` | Arabic lightbox |

One visual polish pass was done after inspecting these: the hero headline lacked contrast over the
bright limewash wall, so a reading-side scrim (mirrored for RTL) was added; 01 and 08 were re-captured.
Earlier render iterations also fixed faceted bougainvillea and black deck lanterns before the finals.

## Limitations and honest notes

* Renders are stylised procedural CGI (no scanned textures, simple foliage); they read as
  architectural visualisation, not photography — and are labelled CGI everywhere.
* The night still is blue-hour lighting rather than full darkness.
* Native date inputs follow the browser's locale/format (e.g. mm/dd/yyyy in an en-US browser), not the
  page language.
* Only Chromium was tested (the only browser available in the container). Firefox/Safari untested.
* Booking state uses `history.replaceState`, so the browser Back button leaves the page rather than
  stepping back; the in-page Back and the step links cover navigation.
* Screen-reader behaviour was checked structurally (names, roles, live regions, focus) but not with a
  real screen reader.
* Blender's GPL licence status for rendered output is stated as our understanding in
  ASSET_LICENSES.md; confirm before commercial use.
* Absolute OG URLs default to `http://localhost:4176` unless `NEXT_PUBLIC_SITE_URL` is set at build.

## Remaining blockers

None. No paid services, secrets or external APIs are required.

## Production commands

```bash
pnpm install --frozen-lockfile
NEXT_PUBLIC_SITE_URL=https://your-host.example pnpm build
pnpm start            # or upload ./out to any static host
```
