# D06 Aelvora — AI editorial image integration report

**Status: ready for owner review. Not published, not deployed, not approved for release.**
Date: 2026-11-30. Branch: `claude/aelvora-image-integration-rxlrlx`, based on baseline
`cb89effa74019e7d24882177ca52787e2cc59921` (fast-forward from `6d91f7c`; no other commits in between).

The five images are **AI-generated editorial concepts** supplied and approved by the owner. They are not
photographs, not model-exact renders of the Aelvora architecture and not real client work. Every placement
is labelled in context in English and Arabic, and the original CGI renders, their labels, the 3D model, the
site-plan fallback and all booking logic are unchanged.

## 1. Source acquisition and verification

* Input: `D06_AELVORA_Images.zip` uploaded to this session (13,066,260 bytes,
  SHA-256 `eb9ab6c5f0361defe9e4a90df434480a55bc7b4a186f3a9c59aec3e1fa0bfddf`).
* Archive inspected before extraction: exactly 5 entries, all regular files (mode 0644), flat names,
  no directories, no `..`, no absolute paths, no symlinks. Extracted by explicit name into an empty
  temporary directory.
* All five decode (PNG, 8-bit RGB, non-interlaced) and match the inventory exactly:

| Source | Native px | SHA-256 | Match |
|---|---|---|---|
| `hero-day.png` | 1672 × 941 | `ed3a39c88b17a3ed691ca9c9b7a35d5ae87b3917a4cea90c0102984079b61398` | ✓ |
| `hero-night.png` | 1672 × 941 | `4b01b34de0a00b9027ee0fb6ab9e0a50f09ca25315bdbef6417c5968ec75fc48` | ✓ |
| `suite.png` | 1671 × 941 | `dd08cb0825c7949db61c1438dba48495df7f06f5410f1596563d179256da1007` | ✓ |
| `villa-dusk.png` | 1672 × 941 | `d0ff6a2163e9f3f225c1d8fa8268ee2c8561cc6995dc19a2318c9b5cb2c7c5a4` | ✓ |
| `dining.png` | 1671 × 941 | `1ac8ea280ab2b1c168b7bf001ab8c8c771daf2a6ea9dec6a88648170458789e2` | ✓ |

Provenance (from the owner): ChatGPT image generation, generation date reported as 2026-11-30. Prompts were
not supplied. None of the images meets the brief's 2560 px (3200 px hero) delivery size; nothing was upscaled.

## 2. Pipeline and safeguards

* `scripts/editorial-sources.json` — recorded hashes and native sizes.
* `scripts/build-editorial-images.mjs` — reads `editorial-src/` (git-ignored; raw PNGs are **not committed**
  and never reach `public/`), refuses any file whose SHA-256 or dimensions differ, refuses output names not
  prefixed `ai-`, writes `public/images/ai-*` and a **separate** manifest `src/generated/editorial-images.ts`.
* `scripts/build-images.mjs` (CGI pipeline) now refuses source PNGs whose hash matches an editorial image
  (the files share names such as `hero-day.png`) and refuses `ai-` job names. It still writes only
  `src/generated/images.ts`, so re-running it cannot drop or overwrite editorial entries.
* `src/lib/images.ts` merges both manifests for `<Picture>` and exposes `isAiConcept()`, which drives every
  label. `Feature` throws at build time if an AI image is passed without a label.

Reproduce:

```bash
mkdir -p editorial-src && unzip -j D06_AELVORA_Images.zip -d editorial-src   # 5 PNGs, see hashes above
node scripts/build-editorial-images.mjs
pnpm build && pnpm start &   # then:
node scripts/screenshots-image-integration.mjs
```

Encoding: sharp 0.35.5 (existing dev dependency), same settings as the CGI pipeline — AVIF q52 effort 6,
WebP q74, progressive mozjpeg q78. Widths: the matching CGI job's breakpoints that do not exceed the
(cropped) native width; the native width is added only when it is >10% larger than the largest kept
breakpoint (so 1672 px was not added next to 1600). No enlargement anywhere (enforced by a test).

## 3. Source → derivative → route mapping

| Source | Derivative (px) | Widths | Route / component | Label in context |
|---|---|---|---|---|
| `hero-day.png` | `ai-hero-day` 1672×941 (full frame) | 640, 1024, 1600 | `/en/`, `/ar/` — `Hero` (Day state, LCP, `fetchpriority=high`, eager) | Hero badge: "AI-generated concept image — illustrative, not a photograph" / Arabic equivalent (short form ≤480 px) |
| | `ai-hero-day-portrait` 753×941 (4:5 crop, left 125 px) | 480, 753 | same, `(max-aspect-ratio: 4/5)` art direction | same |
| | `ai-hero-day` | | `/{en,ar}/gallery/` item "A pool terrace, late afternoon" | "AI concept" chip |
| `hero-night.png` | `ai-hero-night` 1672×941 | 640, 1024, 1600 | `/{en,ar}/gallery/` only — "A pool terrace at blue hour (a separate view)" | chip; alt says it is a separate view, not the afternoon image at night |
| `suite.png` | `ai-suite` 1671×941 | 640, 1024, 1600 | `/{en,ar}/gallery/` only — "A suite opening onto a pool terrace (illustrative, not a specific room)" | chip; alt says "not the layout of any room type on this site" |
| `villa-dusk.png` | `ai-villa-dusk` 1672×941 | 640, 1024, 1600 | `/{en,ar}/rooms/villa-calvessa/` — `PageHero` (first item of the villa gallery) and gallery strip; `/{en,ar}/gallery/` | Page-hero badge; "AI concept" chip in strip |
| | `ai-card-villa` 1255×941 (4:3 crop, left 125 px) | 480, 800, 1200 | Villa room card (`RoomCard` via `src/lib/editorial.ts`): home, `/rooms/`, other room pages | "AI concept" chip on the card |
| `dining.png` | `ai-dining` 1671×941 | 640, 1024, 1600 | `/{en,ar}/dining/` — "A sample evening" `Feature` (replaces the CGI `dining` image there); `/{en,ar}/gallery/` | chip + fine-print note: "an AI-generated concept shown for mood only — not an exact view of Salina, which is set as one long table" |

Derivative bytes (all 7 entries): AVIF 1,209,211 B, WebP 1,893,294 B, JPEG 2,289,712 B (60 files). Examples:
`ai-hero-day-1600.avif` 81.3 KB (CGI `hero-day-1600.avif` 29.1 KB), `ai-hero-day-portrait-753.avif`
47.8 KB, `ai-villa-dusk-1600.avif` 127.1 KB, `ai-dining-1600.avif` 152.5 KB. The AI images are far more
detailed than the flat CGI renders, so they compress less at the same quality.

**Crops / focal points.** Full-frame derivatives keep the native 16:9-ish ratio (1672:941). Portrait hero
crop centre x = 0.30: arches, bougainvillea, olive pot, loungers and pool edge; it drops the island. Villa card
crop centre x = 0.45: pergola dining, lit bedroom door, fire bowl and pool; it drops the olive branch at the
right edge. Neither crop cuts an essential subject; the images contain no text or wordmarks.

### Hero lighting switch (owner decision in this session)

The home hero's Day / Blue-hour switch cross-fades two CGI renders taken from **the same camera**. The AI
images do not share that camera, with the CGI renders or with each other. As chosen by the owner:
Day shows `ai-hero-day`; choosing Blue hour cuts (0.3 s) to the CGI day render, then cross-fades (1.1 s) to the
CGI blue-hour render, and the badge changes to "CGI render — not a photograph". Returning to Day reverses this
and the editorial image comes back after the CGI cross-fade. The lighting transition therefore only ever
runs between matched frames, and the two AI images are never presented as one view. The CGI pair loads only
when the visitor reaches for the switch (hover, focus or touch) or Blue hour is active (including `?light=night`
and the remembered preference). The switch still drives the 3D model on `/explore/`.

### What was not changed

The CGI renders and all their labels and placements are unchanged, except that the dining page's menu
feature now shows `ai-dining` instead of CGI `dining`. The CGI `dining` render remains in the gallery and
the `detail-table` crop. Also unchanged: the 3D model and site-plan fallback, rates, capacity, offers,
extras, URL state, back/forward and room links, booking-step thumbnails (`rooms.ts` is untouched, so the
booking flow still shows the CGI villa card), the OG image, `noindex` and the fictional-project disclosure.

## 4. Fidelity exceptions (reported, not asserted as equivalent)

* **hero-day vs hero-night**: different cameras and compositions (arches/wall vs a single stone arch and
  headland). Not a day/night pair.
* **suite vs Sea Suite**: the AI suite has rough stone walls, a limestone floor, glazed sliding doors, a
  bed side-on to the view and a private pool terrace. The Sea Suite is described as upper floor, cotto floor,
  a single deep arch and a bed facing the sea, with no private pool. The association is not supported, so the
  image is used only as general, labelled suite imagery in the gallery. The Sea Suite keeps its CGI renders.
* **villa-dusk vs Villa Calvessa**: broadly consistent (private pool, pergola, lit bedroom, sea, dusk). The
  kitchen is not visible and the layout is not a plan of the villa; it is labelled "illustrative". The CGI villa
  render (which re-uses the plunge-terrace set) remains in the villa gallery.
* **dining vs Salina**: the AI image shows several restaurant tables, while Salina is written as one long
  table. This is disclosed on the page in both languages.
* **Material palette**: the AI images use rough stone and travertine where the CGI world uses limewashed
  plaster and cotto. That is acceptable for labelled concepts but not a match.
* All five are 1671–1672 px wide, below the brief's 2560/3200 px. On a Pixel 7 (412 CSS px, DPR 2.625) the
  portrait hero is 753 px for a ~1080 px slot, and desktop displays above 1600 px width get the 1600 px file,
  so both are upscaled by the browser. Visible softness on high-DPR screens is possible.

## 5. Other changes needed for accuracy and layout (minimal)

* Copy that became false was amended, not removed. Disclosure ("All images are CGI renders" → "Images are CGI
  renders or AI-generated concepts (labelled), not photographs."; Arabic equivalent), FAQ answer, footer
  credits, site meta description, and gallery page lede and meta description. `README.md`, `ASSET_LICENSES.md`
  and `docs/IMAGE_BRIEFS.md` were updated.
* **Contrast**: the AI hero is brighter behind the headline than the CGI render. An extra reading scrim
  belongs to the editorial layer only, so it fades out with it and the CGI states are unchanged.
* **Disclosure font**: the longer disclosure sentence re-wrapped when the webfont replaced the fallback and
  pushed the whole hero down. Measured CLS reached 0.26 at EN 375 px and 0.84 at AR 1440 px. The disclosure bar
  now uses the system font stack (no swap). This also removes pre-existing Arabic shifts.
* Narrow screens (≤480 px) show a shorter badge text so it stays on one line.

## 6. Tests

Commands: `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`
(Playwright; projects unit/desktop/mobile/no-webgl), `pnpm test:unit`.

| | Baseline (`cb89eff`) | After |
|---|---|---|
| lint / typecheck / build | pass / pass / pass | pass / pass / pass |
| Playwright | 81 tests: 79 passed, **2 failed** | **99 passed, 0 failed** |
| per project | unit 24, desktop 46, mobile 10, no-webgl 1 | unit 24, desktop 63, mobile 11, no-webgl 1 |
| `pnpm test:unit` | 0 tests (`tests/unit/` does not exist) | 0 tests (unchanged) |

* Baseline failures were `booking.spec.ts › complete mobile flow…` in the desktop and mobile projects
  ("Clicking the checkbox did not change its state" on the Cliff Suite radio). It passed 4/4 repeats in
  isolation on **both** baseline and new builds, so it is intermittent under parallel load and pre-existing.
  It did not fail in the two final full runs, but it was not fixed.
* Existing test changed: `journeys.spec.ts` gallery counts 13 → 18 total and 3 → 4 in Dining (five items
  added); it now also asserts the "AI concept" label in the lightbox. No assertion was removed or relaxed.
* New `tests/media.spec.ts` (15 tests). For EN and AR: the hero opens on the decoded AI image (AVIF,
  landscape on desktop), the AI badge shows, and the CGI pair is absent until interaction. Blue hour loads
  and decodes the matched CGI pair with the CGI badge, and Day returns. On every route in both locales, after
  real scrolling and decode, every AI image has an AI label in its own container, no CGI label, and localized
  alt text; all five sources are placed. Villa, dining, rooms and Sea Suite placements are checked, and
  booking thumbnails stay CGI. Disclosure, FAQ and `noindex` are checked, and no request leaves localhost.
  At 320/375/412/1440/1536 px in both locales: the portrait crop below desktop, image box stable, badge on
  screen, no horizontal overflow, CLS < 0.05. On a Pixel 7, exactly one hero file is fetched
  (`ai-hero-day-portrait-753.avif`).
* New `tests/media-assets.spec.ts` (3 Node-side tests): every width × format exists with the right size, nothing
  is wider than its source, the aspect ratio holds, no stray `ai-` files, no source PNG in `public/`, and no
  `ai-` name in the CGI manifest.

Environment: Linux container, Playwright 1.63.0 Chromium only, software WebGL (SwiftShader), no GPU, no
Safari/Firefox, no real devices. Device emulation is viewport/DPR emulation only.

## 7. Layout shift and contrast (measured, Chromium, local server)

Home page CLS (max of 2 loads):

| | en 320 | en 375 | en 412 | en 1440 | ar 320 | ar 375 | ar 412 | ar 1440 |
|---|---|---|---|---|---|---|---|---|
| baseline | 0.016 | 0.009 | 0.004 | 0.005 | 0.158 | 0.027 | 0.289 | 0.046 |
| after | 0.013 | 0.000 | 0.003 | 0.002 | 0.025 | 0.021 | 0.020 | 0.044 |

Hero text contrast: white text against the composited background behind each text run's own bounds (95th
percentile brightest / median; text-shadow ignored, so these are conservative):

| | eyebrow | title | lede |
|---|---|---|---|
| en 1440 baseline → after | 6.3/10.9 → 7.7/12.1 | 5.2/9.5 → 7.8/12.4 | 10.4/13.1 → 11.0/14.2 |
| ar 1440 | 5.6/6.0 → 9.4/12.4 | 5.4/7.8 → 10.9/13.1 | 10.0/13.6 → 13.9/15.6 |
| en 412 | 3.5/4.2 → 3.8/7.6 | 4.3/8.0 → 5.8/9.8 | 8.4/11.2 → 9.6/13.0 |
| en 375 | 2.9/4.1 → 2.7/6.3 | 3.8/6.5 → 4.3/8.5 | 8.1/11.0 → 9.7/12.8 |
| ar 375 | 3.8/4.6 → 4.1/8.0 | 5.0/7.8 → 5.9/10.6 | 8.2/11.0 → 9.5/12.7 |
| en 320 | 5.2/6.9 → 6.2/17.5 | 1.8/3.6 → 2.1/5.5 | 3.9/5.7 → 4.5/9.0 |
| ar 320 | 2.2/6.7 → 1.9/6.7 | 1.8/4.0 → 2.1/5.6 | 5.2/10.0 → 6.5/11.6 |

Medians improve everywhere. Weak worst-case spots that also exist at baseline: the 320 px title, and the
eyebrow at 375/320 px over bright wall or sky.

## 8. Performance (same method before/after)

Static (`node scripts/measure.mjs`): home initial JS 587.6 → 591.1 KB raw, 181.9 → 183.3 KB gzip. The
increase is the editorial manifest's inline placeholders in the client bundle. The deferred 3D chunk is
unchanged (137.8 KB gzip) and is not loaded on marketing routes. Whole static export 12.59 → 17.87 MB
(+5.3 MB: all formats and widths of the AI images; visitors download one format per image).

Runtime transfer on first load (Chromium, cache disabled, local server, `load` + 2.5 s, no scrolling;
encoded bytes; includes HTML, JS, CSS, fonts, images):

| Page | Viewport | Baseline total / images | After total / images | LCP image after |
|---|---|---|---|---|
| `/en/` | 1440×900 | 881.4 / 101.2 KB | 954.6 / 168.2 KB | `ai-hero-day-1600.avif` |
| `/en/` | Pixel 7 | 876.1 / 95.9 KB | 884.5 / 98.2 KB | `ai-hero-day-portrait-753.avif` |
| `/ar/` | 1440×900 | 1161.0 / 101.2 KB | 1235.4 / 168.2 KB | `ai-hero-day-1600.avif` |
| `/en/rooms/villa-calvessa/` | 1440×900 | 720.2 / 60.4 KB | 861.7 / 194.8 KB | `ai-villa-dusk-1600.avif` |
| `/en/rooms/villa-calvessa/` | Pixel 7 | 701.2 / 41.4 KB | 835.7 / 168.8 KB | `ai-villa-dusk-1600.avif` |
| `/en/dining/` | 1440×900 | 689.8 / 75.7 KB | 756.4 / 140.2 KB | `dining-night-1600.avif` (CGI, unchanged) |
| `/en/dining/` | Pixel 7 | 702.3 / 88.2 KB | 826.2 / 210.0 KB | unchanged |
| `/en/gallery/` | 1440×900 | 775.9 / 137.9 KB | 808.0 / 155.2 KB | unchanged |
| `/en/gallery/` | Pixel 7 | 949.5 / 311.5 KB | 1504.7 / 852.0 KB | unchanged |

The home page fetches no CGI hero file, no hidden-locale file and no raw PNG on first load. Choosing Blue hour
adds the CGI pair (≈29 + 28 KB AVIF at 1600 px). Timings were not measured, because a local server says nothing
about real networks. The largest regression is the gallery on phones: Chromium's lazy-load margin pulls in
several AI images at the 1600 px breakpoint. Adding a ~1200 px breakpoint for `ai-*` would reduce this, but
that is outside "existing breakpoints", so it is left as a recommendation.

## 9. Screenshots

`docs/screenshots/image-integration/` (new directory; earlier evidence untouched), captured after decode with
`scripts/screenshots-image-integration.mjs`:
01 EN desktop hero (AI) · 02 AR desktop hero (AI, not mirrored) · 03 EN Blue hour (CGI pair, CGI badge) ·
04 EN 375 px portrait · 05 AR 320 px portrait · 06 EN Pixel 7 · 07/08 EN/AR villa hero · 09 villa gallery strip
(AI + CGI chips) · 10 rooms listing villa card · 11/12 EN/AR dining feature with note · 13 gallery AI items ·
14 lightbox AI suite · 15 AR lightbox AI blue hour · 16 Pixel 7 villa hero · 17 Sea Suite hero (CGI,
unchanged) · 18 Explore 3D (unchanged).

## 10. Unresolved / for the owner

1. **Release approval** — the owner should review the screenshots, especially the hero switch behaviour
   (cut to CGI on Blue hour) and the dining/villa fidelity notes.
2. **Resolution** — sources are ~1672 px; higher-resolution originals would remove browser upscaling on
   high-DPR phones (portrait hero) and wide desktops.
3. **Rights** — no licence or trademark claim is made; confirm the generator's terms cover intended use.
4. **Arabic copy** — the new Arabic labels, alts and notes were written in this session; a native-speaker review
   is recommended.
5. **AR 320 px** — the hero badge touches the eyebrow line (one line; the identical overlap exists at baseline
   with the CGI badge, measured).
6. **Phone gallery weight** — see §8.
7. **Pre-existing, not changed**: the intermittent booking mobile test; on `/explore/` the header shows white
   nav over the light page background (same in the baseline screenshot `docs/screenshots/11-…`).
8. Only Chromium was tested; there was no Safari/Firefox, real device or GPU testing.
