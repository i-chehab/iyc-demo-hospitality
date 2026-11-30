#!/usr/bin/env node
/**
 * Builds responsive production images from the raw Blender renders.
 *
 *   node scripts/build-images.mjs [renderDir]
 *
 * renderDir defaults to ./renders and must contain hero-day.png, hero-night.png,
 * suite.png and dining.png (see scripts/blender/render-all.sh). Missing renders are
 * replaced by an honest, clearly-labelled gradient placeholder so the site never
 * ships a broken image.
 *
 * Output: public/images/<name>-<width>.<avif|webp|jpg>, public/og/*.jpg and
 * src/generated/images.ts (dimensions, widths, average colour, tiny blurred placeholder).
 *
 * Incremental: when a job's source render is missing but its outputs and manifest entry already
 * exist (and are not placeholders), the existing files are kept as they are. Raw renders are
 * git-ignored, so this lets new shots be added without re-rendering the earlier ones.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const RENDERS = path.resolve(process.argv[2] ?? path.join(ROOT, "renders"));
const OUT = path.join(ROOT, "public", "images");
const OG = path.join(ROOT, "public", "og");
const MANIFEST = path.join(ROOT, "src", "generated", "images.ts");

// The owner-supplied AI editorial images share file names with these renders (hero-day.png, suite.png, …).
// They are encoded separately by scripts/build-editorial-images.mjs; refuse them here so they can never
// replace a CGI render or its labels by accident.
const EDITORIAL_SHA256 = new Set(
  Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "editorial-sources.json"), "utf8")).sources).map((s) => s.sha256),
);

/**
 * name, source render, crop (centre x/y and width as fractions of the source, target aspect), widths.
 * A crop of null keeps the whole frame.
 */
const JOBS = [
  { name: "hero-day", src: "hero-day", crop: null, widths: [640, 1024, 1600, 2400] },
  { name: "hero-night", src: "hero-night", crop: null, widths: [640, 1024, 1600, 2400] },
  { name: "hero-day-portrait", src: "hero-day", crop: { cx: 0.44, cy: 0.5, h: 1, aspect: 4 / 5 }, widths: [480, 800, 1152] },
  { name: "hero-night-portrait", src: "hero-night", crop: { cx: 0.44, cy: 0.5, h: 1, aspect: 4 / 5 }, widths: [480, 800, 1152] },
  { name: "suite", src: "suite", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "dining", src: "dining", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "room-terrace", src: "hero-day", crop: { cx: 0.25, cy: 0.52, h: 0.62, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "room-sea-suite", src: "suite", crop: { cx: 0.52, cy: 0.5, h: 0.92, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "room-cliff-suite", src: "hero-night", crop: { cx: 0.36, cy: 0.5, h: 0.7, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "detail-arches", src: "hero-day", crop: { cx: 0.17, cy: 0.33, h: 0.62, aspect: 4 / 5 }, widths: [480, 800, 1100] },
  { name: "detail-table", src: "dining", crop: { cx: 0.3, cy: 0.66, h: 0.6, aspect: 1 }, widths: [480, 800] },
  // v2 shots: rooms, wellness, coast and evening variants
  { name: "terrace-room", src: "terrace-room", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "card-terrace-room", src: "terrace-room", crop: { cx: 0.36, cy: 0.56, h: 0.86, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "cliff-plunge", src: "cliff-plunge", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "card-cliff-suite", src: "cliff-plunge", crop: { cx: 0.3, cy: 0.45, h: 0.8, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "villa-dusk", src: "villa-dusk", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "card-villa", src: "villa-dusk", crop: { cx: 0.55, cy: 0.55, h: 0.9, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "spa-grotto", src: "spa-grotto", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "jetty", src: "jetty", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "dining-night", src: "dining-night", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "suite-night", src: "suite-night", crop: null, widths: [640, 1024, 1600, 1920] },
];

const QUALITY = { avif: 52, webp: 74, jpg: 78 };

function placeholderSvg(label, w = 1920, h = 1080) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#c9d6dc"/><stop offset="0.55" stop-color="#e9dfd0"/><stop offset="1" stop-color="#8a9da3"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <text x="50%" y="50%" font-family="sans-serif" font-size="${Math.round(w / 40)}" fill="#33444a" text-anchor="middle">
    Placeholder — render "${label}" unavailable</text></svg>`);
}

async function loadSource(name) {
  const file = path.join(RENDERS, `${name}.png`);
  if (fs.existsSync(file)) {
    const sha = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    if (EDITORIAL_SHA256.has(sha)) {
      throw new Error(`${file} is an AI editorial image, not a CGI render — use scripts/build-editorial-images.mjs (editorial-src/) instead`);
    }
    return { img: sharp(file), placeholder: false };
  }
  console.warn(`! missing ${file} — using labelled placeholder`);
  const w = name.startsWith("hero") ? 2560 : 1920;
  const h = Math.round((w * 9) / 16);
  return { img: sharp(placeholderSvg(name, w, h)).png(), placeholder: true };
}

function cropBox(meta, crop) {
  if (!crop) return { left: 0, top: 0, width: meta.width, height: meta.height };
  let height = Math.round(meta.height * crop.h);
  let width = Math.round(height * crop.aspect);
  if (width > meta.width) {
    width = meta.width;
    height = Math.round(width / crop.aspect);
  }
  const left = Math.min(meta.width - width, Math.max(0, Math.round(meta.width * crop.cx - width / 2)));
  const top = Math.min(meta.height - height, Math.max(0, Math.round(meta.height * crop.cy - height / 2)));
  return { left, top, width, height };
}

function readExistingManifest() {
  try {
    const src = fs.readFileSync(MANIFEST, "utf8");
    const json = src.slice(src.indexOf("IMAGES = ") + 9, src.lastIndexOf(" as const"));
    return JSON.parse(json);
  } catch {
    return {};
  }
}

function canReuse(job, entry) {
  if (!entry || entry.isPlaceholder) return false;
  return entry.widths.every((w) => Object.keys(QUALITY).every((fmt) => fs.existsSync(path.join(OUT, `${job.name}-${w}.${fmt}`))));
}

async function main() {
  for (const job of JOBS) if (job.name.startsWith("ai-")) throw new Error(`"ai-" names are reserved for editorial images: ${job.name}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(OG, { recursive: true });
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  const existing = readExistingManifest();
  const manifest = {};
  const cache = new Map();
  let bytes = 0;

  for (const job of JOBS) {
    const hasSource = fs.existsSync(path.join(RENDERS, `${job.src}.png`));
    if (!hasSource && canReuse(job, existing[job.name])) {
      manifest[job.name] = existing[job.name];
      console.log(`= ${job.name} (kept existing outputs; source render not present)`);
      continue;
    }
    if (!cache.has(job.src)) {
      const { img, placeholder } = await loadSource(job.src);
      const buf = await img.toBuffer();
      cache.set(job.src, { buf, meta: await sharp(buf).metadata(), placeholder });
    }
    const { buf, meta, placeholder } = cache.get(job.src);
    const box = cropBox(meta, job.crop);
    const base = sharp(buf).extract(box);
    const widths = job.widths.filter((w) => w <= box.width);
    if (!widths.includes(Math.min(box.width, job.widths.at(-1)))) widths.push(Math.min(box.width, job.widths.at(-1)));

    for (const w of widths) {
      const resized = base.clone().resize({ width: w, withoutEnlargement: true });
      for (const [fmt, q] of Object.entries(QUALITY)) {
        const file = path.join(OUT, `${job.name}-${w}.${fmt}`);
        const pipe = fmt === "avif" ? resized.clone().avif({ quality: q, effort: 6 }) : fmt === "webp" ? resized.clone().webp({ quality: q }) : resized.clone().jpeg({ quality: q, mozjpeg: true, progressive: true });
        await pipe.toFile(file);
        bytes += fs.statSync(file).size;
      }
    }
    const tiny = await base.clone().resize(24).blur(0.6).webp({ quality: 40 }).toBuffer();
    const { dominant } = await base.clone().stats();
    const hex = "#" + [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, "0")).join("");
    manifest[job.name] = {
      width: box.width,
      height: box.height,
      widths: widths.sort((a, b) => a - b),
      color: hex,
      placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
      isPlaceholder: placeholder,
    };
    console.log(`✓ ${job.name} ${box.width}x${box.height} → ${widths.join(", ")}`);
  }

  // Social preview (local, 1200x630)
  const hero = cache.get("hero-day");
  if (hero) {
    const ogBox = cropBox(hero.meta, { cx: 0.46, cy: 0.5, h: 1, aspect: 1200 / 630 });
    await sharp(hero.buf).extract(ogBox).resize(1200, 630).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OG, "aelvora-og.jpg"));
    console.log("✓ og/aelvora-og.jpg");
  } else {
    console.log("= og/aelvora-og.jpg (kept)");
  }

  const ts = `/* Generated by scripts/build-images.mjs — do not edit by hand. */
export interface ImageEntry {
  width: number;
  height: number;
  widths: number[];
  color: string;
  placeholder: string;
  isPlaceholder: boolean;
}

export const IMAGES = ${JSON.stringify(manifest, null, 2)} as const satisfies Record<string, ImageEntry>;

export type ImageName = keyof typeof IMAGES;
`;
  fs.writeFileSync(MANIFEST, ts);
  console.log(`wrote ${path.relative(ROOT, MANIFEST)}; image bytes ${(bytes / 1024 / 1024).toFixed(2)} MB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
