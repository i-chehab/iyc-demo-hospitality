# Aelvora — IYC hospitality concept demo

A cinematic, bilingual (English / العربية) website for **Aelvora**, a *fictional* Mediterranean
cliffside retreat on the invented island of Calvessa, with an accessible, fully simulated booking flow.

> **Concept demo.** The resort, island, people, rates and availability are synthetic. All images are
> procedurally generated CGI renders, not photographs. Nothing is booked, charged, stored or sent;
> the only external link is the inquiry CTA to https://iyc.global/.

* Next.js 16 (App Router, static export) · React 19 · TypeScript · hand-written CSS
* three.js (lazy-loaded) for a small architectural maquette, with an SVG site-plan fallback
* Blender 5.3 (Python module, CPU Cycles) for the four production stills
* Playwright functional tests (desktop, mobile, no-WebGL) + pure-function pricing tests

See [`docs/DESIGN.md`](docs/DESIGN.md) for design decisions, [`docs/REPORT.md`](docs/REPORT.md) for
measured results and limitations, and [`ASSET_LICENSES.md`](ASSET_LICENSES.md) for provenance.

## Requirements

* Node.js ≥ 20.9 (tested with 22.23), pnpm 10 (`corepack enable`)
* For tests/screenshots: Chromium via `@playwright/test` 1.63 (`pnpm exec playwright install chromium`
  if your machine doesn't already have it)
* Only to re-render images: Python 3.13 with `bpy==5.3.0` (or the Blender 5.3 binary)

## Commands

```bash
pnpm install          # install pinned dependencies (lockfile committed)
pnpm dev              # dev server on http://localhost:4176
pnpm build            # static export to ./out
pnpm start            # serve ./out on http://localhost:4176
pnpm lint             # ESLint (next core-web-vitals + typescript)
pnpm typecheck        # tsc --noEmit
pnpm test             # Playwright: unit + desktop + mobile + no-WebGL (needs `pnpm build` first)
node scripts/measure.mjs       # compressed JS/CSS/image sizes of ./out
node scripts/screenshots.mjs   # regenerate docs/screenshots (needs `pnpm start` running)
```

Routes: `/` (language gateway — remembers the last choice, else follows the browser), `/en/`, `/ar/`,
`/en/stay/`, `/ar/stay/`. Booking state is kept in the query string, e.g.
`/en/stay/?in=2027-05-12&out=2027-05-16&a=2&c=1&room=sea-suite&board=half&x=sail&step=4`.
`?light=night` opens the home page in the evening lighting.

Set `NEXT_PUBLIC_SITE_URL` at build time to the public origin so Open Graph URLs are absolute
(defaults to `http://localhost:4176`). Pages are marked `noindex` on purpose: a fictional resort should
not appear in search results.

## Images

```bash
# 1. render (bounded, checkpointed: existing PNGs are skipped)
BPY_PYTHON=/path/to/python-with-bpy scripts/blender/render-all.sh renders final
# 2. build responsive AVIF/WebP/JPEG crops, OG image and src/generated/images.ts
node scripts/build-images.mjs renders
```

Raw renders (`renders/`) are git-ignored; the optimised outputs in `public/images` and the manifest are
committed. If a render is missing, `build-images.mjs` emits a clearly labelled placeholder instead of
leaving a broken image.

## Deployment

`out/` is a plain static site and can be served by any static host. No deployment has been made from
this repository.

## Project layout

```
src/app/[locale]/        layout (lang/dir, metadata), home, stay (booking)
src/app/(root)/          language gateway at /
src/components/          sections, Picture, Header, Gallery, booking/, explore/ (three.js + plan)
src/lib/                 rooms & rates, pricing/validation, URL state, site constants
src/i18n/                en.ts, ar.ts (same shape, type-checked), formatting helpers
scripts/blender/         procedural scene generator + bounded render script
scripts/                 image pipeline, measurement, screenshots
tests/                   Playwright specs
docs/                    DESIGN.md, REPORT.md, screenshots/
```
