# Aelvora — image briefs for photo-like replacements

**Status:** the site ships with original procedural CGI renders (Blender, CPU Cycles). They are coherent in
architecture, materials and light, and every one is labelled CGI on the site — but they read as
architectural visualisation, **not** as photography. Photo-like campaign imagery was a primary goal of this
brief and is **not achieved** with the tools used here. These briefs describe what to commission or
generate so the site can be upgraded without code changes.

## Ground rules for any replacement

* Aelvora and Calvessa are fictional. Do **not** use photographs of any real hotel, villa or identifiable
  place and present them as Aelvora. Generated images must be labelled as generated/illustrative on the
  site (the `CGI` chip and the hero badge text can be re-worded, e.g. "AI-generated illustration").
* Record provenance for every file in `ASSET_LICENSES.md`: tool/model, prompt or photographer, licence,
  date, any attribution, and who approved it. No paid stock unless the owner buys a licence that permits
  web use and derivatives.
* Keep one coherent world: limewashed rubble walls in warm off-white (not stark white), round-headed
  arches, cotto/terracotta floors inside, pale limestone pavers outside, oak pergola beams, magenta
  bougainvillea, cypresses, olive and agave in terracotta pots, linen in sand/white with deep-blue accents,
  a long low island on the western horizon, Mediterranean light. No people's faces, no logos, no text.
* Deliver at least 2560 px on the long edge (heroes 3200 px), sRGB, no watermark. Drop originals in a
  `renders/` folder using the file names below and run `node scripts/build-images.mjs renders` — the
  pipeline makes AVIF/WebP/JPEG sizes, crops and the manifest. Crops are configured in
  `scripts/build-images.mjs` (`JOBS`).

## Shot list

| # | File name (`renders/…png`) | Used on | Subject | Camera & framing | Aspect | Light / finish |
|---|---|---|---|---|---|---|
| 1 | `hero-day` | Home hero, OG image, gallery | Infinity-pool terrace on a cliff edge; arched loggias on the left with bougainvillea; three teak loungers; pool edge vanishing into open sea; island on horizon | Standing eye height (1.6–2.3 m), 24–28 mm equiv., looking west across the pool; horizon in upper third; leave the left 45 % calm for headline text | 16:9 (also 4:5 portrait crop) | Late afternoon sun from back-left, warm, crisp shadows; natural, not HDR |
| 2 | `hero-night` | Home hero "Blue hour", gallery, CTA band | **Exactly** the same camera and composition as #1 | identical to #1 (lock tripod) | 16:9 | Blue hour (sun 4–8° below horizon), pool lit from within, warm lanterns and sconces; sky deep blue, not black |
| 3 | `terrace-room` | Terrace Room page + card, Rooms hero | Private terrace of a pool-level room: built-in plaster daybed with linen cushions, oak pergola casting striped shade, low parapet, sea beyond, arched door with sheer curtain | 24 mm, 1.5 m, three-quarter view toward the daybed and sea | 16:9 (+4:3 crop) | Mid-afternoon, warm |
| 4 | `suite` / `suite-night` | Sea Suite page, gallery, offer card | Upper-floor suite: deep round arch framing the island, cotto floor, oak-beamed ceiling, bed facing the sea, low lounge chair, woven pendant, sheer curtain | 20–24 mm from the room's back corner, same camera for day and blue hour | 16:9 | Morning sun raking the floor / blue hour with pendant lit |
| 5 | `cliff-plunge` | Cliff Suite page + card, Offers hero | Lower cliff terrace with a small heated plunge pool whose edge disappears into the sea; upper-level arches and an outside stair; two loungers | 24 mm, 2 m high, looking west past the pool to the sun's reflection | 16:9 (+4:3 crop) | Golden hour, sun low and slightly off-axis, gentle flare |
| 6 | `villa-dusk` | Villa page + card | **A distinct villa building** (currently a re-use of #5's set): two-bedroom limewashed house, pergola kitchen, private pool, lit arches | 24 mm from the far pool edge looking back at the house | 16:9 (+4:3 crop) | Blue hour, interiors glowing warm |
| 7 | `dining` / `dining-night` | Dining page, home feature, autumn offer | One long oak table set for six under an oak-and-linen pergola; lemons, carafes, blue-rimmed plates; sea and island beyond; cypresses on the right | 30 mm, seated eye height (1.3 m), along the table | 16:9 | Late afternoon / blue hour with string lights and candles |
| 8 | `spa-grotto` | Spa page hero, home spa feature | Limestone sea cave at the waterline: rectangular salt pool, candles on the stone floor, linen-covered benches, cave mouth opening to bright sea | 18–20 mm from the back of the cave, low (1.4 m) | 16:9 | Exterior daylight blowing out the mouth slightly; interior lit by candles and warm cove light |
| 9 | `jetty` | Experiences hero, arrive-by-sea offer, spa feature | Stone quay at the foot of the cliff, a white wooden gozzo moored alongside, brass swimming ladder, towels and a basket | 26–28 mm from the quay, 1.7 m | 16:9 | Golden hour, side light on the cliff |
| 10 | *(new)* `dining-detail`, `spa-detail`, `room-detail-*` | Room galleries | Close details: linen and lemons; salt bowl and towels; bedside with ceramics; shutter and arch | 50–85 mm, shallow depth of field | 4:5 | Same light as the parent scene |

## Current state per shot (this branch)

| Shot | Status |
|---|---|
| 1, 2, 4 (day), 7 (day) | Original v1 CGI renders, kept. |
| 3, 4 (blue hour), 5, 7 (blue hour), 8, 9 | New v2 CGI renders from `scripts/blender/aelvora.py`. Coherent, labelled CGI, not photo-real. |
| 6 | v2 CGI render that re-uses the plunge-terrace set from the opposite side at blue hour — acceptable as an illustration, but a dedicated villa scene is still needed. |
| 10 | Not produced; room galleries use 2–3 images each (crops of the parent renders where needed). |

### Owner-supplied AI editorial concepts (2026-11-30)

Five AI-generated images (ChatGPT image generation, owner-supplied) were integrated as **separately labelled
editorial concepts**, not as replacements for the shots above: `hero-day` (home hero, Day state), `villa-dusk`
(villa page and card), `dining` (dining feature) and, in the gallery only, `hero-night` and `suite`. They
are 1671–1672 × 941 px, below the delivery sizes above, and do not meet the model-exact requirements of
this brief (e.g. `hero-night` is not the same camera as `hero-day`; `suite` shows stone walls, a limestone
floor and a private pool rather than the Sea Suite's cotto floor and arch). The CGI renders remain the
reference for shots 1–9. See `docs/IMAGE_INTEGRATION_REPORT.md`.
