# Aelvora — IYC hospitality concept demo

A multi-page, bilingual (English / العربية) website for **Aelvora**, a *fictional* Mediterranean
cliffside retreat on the invented island of Calvessa: rooms and suites with their own pages, dining, spa,
experiences, seasonal offers, gallery, the island, FAQ, a 3D terrace model, and an accessible, fully
simulated booking flow.

> **Concept demo.** The resort, island, people, rates and availability are synthetic. Images are
> procedurally generated CGI renders or labelled AI-generated concept images, not photographs. Nothing is booked, charged, stored or sent;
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
pnpm exec playwright test --workers 2   # on a small machine
node scripts/measure.mjs       # compressed JS/CSS/image sizes of ./out
node scripts/screenshots.mjs   # regenerate docs/screenshots (needs `pnpm start` running)
```

Routes (each under `/en/` and `/ar/`; `/` is a language gateway that remembers the last choice):

| Path | Page |
|---|---|
| `/` | Home: hero (day / blue hour), rooms, dining, spa, a day at Aelvora, experiences, offers, gallery, 3D teaser, island |
| `/rooms/` | Rooms & suites listing + comparison table |
| `/rooms/terrace-room/` · `sea-suite/` · `cliff-suite/` · `villa-calvessa/` | Room detail: gallery, facts, amenities, seasonal rate table, date form → booking |
| `/dining/` · `/spa/` · `/experiences/` | Restaurant Salina, sea-cave spa, experiences (extras link into the booking flow) |
| `/offers/` | Three illustrative offers with terms; each opens the booking review with the offer applied |
| `/gallery/` | Filterable gallery with lightbox |
| `/explore/` | three.js terrace maquette (lazy) with SVG site-plan fallback |
| `/island/` | The house, the (fictional) island, getting here, seasons, amenities |
| `/faq/` | Questions & answers |
| `/stay/` | Booking simulation |

Booking state is kept in the query string, e.g.
`/en/stay/?in=2027-05-12&out=2027-05-16&a=2&c=1&room=sea-suite&board=half&x=sail&offer=slow-spring&step=4`.
Step changes create browser-history entries, so Back/Forward walk the steps. `?light=night` opens the home
page at blue hour. Unknown URLs get a bilingual 404.

Set `NEXT_PUBLIC_SITE_URL` at build time to the public origin so Open Graph URLs are absolute
(defaults to `http://localhost:4176`). Every route sets its own title, description, canonical
URL and `en`/`ar`/`x-default` alternates. Pages are marked `noindex` on purpose (a fictional resort should
not appear in search results) and there is no sitemap; remove `robots` in `src/app/[locale]/layout.tsx`
only after the owner approves publication.

## Images

```bash
# 1. render (bounded, checkpointed: existing PNGs are skipped; THREADS=3 leaves a core free)
BPY_PYTHON=/path/to/python-with-bpy scripts/blender/render-all.sh renders final
# 2. build responsive AVIF/WebP/JPEG crops, OG image and src/generated/images.ts
#    (incremental: images whose raw render is absent keep their committed outputs)
node scripts/build-images.mjs renders
```

Raw renders (`renders/`) are git-ignored; the optimised outputs in `public/images` and the manifest are
committed. If a render is missing and no previous output exists, `build-images.mjs` emits a clearly
labelled placeholder instead of leaving a broken image. See
[`docs/IMAGE_BRIEFS.md`](docs/IMAGE_BRIEFS.md) for photo-like replacement briefs.

Five owner-supplied **AI-generated editorial concept images** use a separate, hash-checked pipeline and
manifest (`ai-*` files, `src/generated/editorial-images.ts`); every placement is labelled "AI concept":

```bash
# PNGs from D06_AELVORA_Images.zip into the git-ignored editorial-src/ (hashes: scripts/editorial-sources.json)
node scripts/build-editorial-images.mjs
node scripts/screenshots-image-integration.mjs   # review evidence → docs/screenshots/image-integration/
```

See [`docs/IMAGE_INTEGRATION_REPORT.md`](docs/IMAGE_INTEGRATION_REPORT.md).

## Deployment

`out/` is a plain static site and can be served by any static host. No deployment has been made from
this repository.

## Project layout

```
src/app/[locale]/        layout (lang/dir), home and every page route (rooms/[room], dining, spa, …, stay)
src/app/(root)/          language gateway at /
src/app/global-not-found.tsx  bilingual 404
src/components/          Header, Footer, PageHero/Breadcrumbs, Rooms, Gallery, Feature, Teasers, QuickBook,
                         booking/, explore/ (three.js + plan)
src/lib/                 rooms & rates, pricing/validation, offers, URL state, routes, metadata helper
src/i18n/                en.ts/ar.ts (home + booking) and pages-en.ts/pages-ar.ts (inner pages);
                         Arabic files are typed against the English shape
scripts/blender/         procedural scene generator + bounded render script
scripts/                 image pipeline, measurement, screenshots
tests/                   Playwright specs
docs/                    DESIGN.md, REPORT.md, IMAGE_BRIEFS.md, screenshots/
```
