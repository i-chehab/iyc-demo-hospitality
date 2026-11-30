#!/usr/bin/env node
/**
 * Encodes the owner-supplied AI-generated editorial concept images into responsive AVIF/WebP/JPEG.
 *
 *   node scripts/build-editorial-images.mjs [sourceDir]
 *
 * sourceDir defaults to ./editorial-src (git-ignored) and must contain the five PNGs listed in
 * scripts/editorial-sources.json. Every file is checked against its recorded SHA-256 and native
 * dimensions before anything is written; a missing or different file stops the build (no placeholders).
 *
 * Output: public/images/ai-<name>-<width>.<avif|webp|jpg> and src/generated/editorial-images.ts.
 * Every output name starts with "ai-" so it can never collide with the CGI pipeline
 * (scripts/build-images.mjs), which writes src/generated/images.ts and refuses these source files.
 *
 * Widths: the existing breakpoints of the matching CGI job, kept only where they do not exceed the
 * (cropped) native width; the native width is added only when it is more than 10% larger than the
 * largest kept breakpoint. Nothing is ever enlarged.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.resolve(process.argv[2] ?? path.join(ROOT, "editorial-src"));
const OUT = path.join(ROOT, "public", "images");
const MANIFEST = path.join(ROOT, "src", "generated", "editorial-images.ts");
const { sources: SOURCES } = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "editorial-sources.json"), "utf8"));

/**
 * name, source key, crop (centre x/y and height as fractions of the source, target aspect) and
 * candidate breakpoints. A crop of null keeps the whole frame. Focal points are documented in
 * docs/IMAGE_INTEGRATION_REPORT.md.
 */
const JOBS = [
  { name: "ai-hero-day", src: "hero-day", crop: null, widths: [640, 1024, 1600, 2400] },
  // portrait art direction for the home hero: arches, bougainvillea, loungers and the pool edge
  { name: "ai-hero-day-portrait", src: "hero-day", crop: { cx: 0.3, cy: 0.5, h: 1, aspect: 4 / 5 }, widths: [480, 800, 1152] },
  { name: "ai-hero-night", src: "hero-night", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "ai-suite", src: "suite", crop: null, widths: [640, 1024, 1600, 1920] },
  { name: "ai-villa-dusk", src: "villa-dusk", crop: null, widths: [640, 1024, 1600, 1920] },
  // room card (4:3): pergola, lit bedroom door, fire bowl and pool; drops the olive branch at the right edge
  { name: "ai-card-villa", src: "villa-dusk", crop: { cx: 0.45, cy: 0.5, h: 1, aspect: 4 / 3 }, widths: [480, 800, 1200] },
  { name: "ai-dining", src: "dining", crop: null, widths: [640, 1024, 1600, 1920] },
];

const QUALITY = { avif: 52, webp: 74, jpg: 78 };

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

function pickWidths(candidates, native) {
  const kept = candidates.filter((w) => w <= native);
  const largest = kept.at(-1) ?? 0;
  if (native > largest * 1.1) kept.push(native);
  return kept;
}

async function loadVerified(key) {
  const spec = SOURCES[key];
  const file = path.join(SRC, spec.file);
  if (!fs.existsSync(file) || fs.lstatSync(file).isSymbolicLink() || !fs.lstatSync(file).isFile()) {
    throw new Error(`missing or not a regular file: ${file}`);
  }
  const buf = fs.readFileSync(file);
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  if (sha !== spec.sha256) throw new Error(`${spec.file}: SHA-256 ${sha} does not match the recorded ${spec.sha256}`);
  const meta = await sharp(buf).metadata();
  if (meta.width !== spec.width || meta.height !== spec.height) {
    throw new Error(`${spec.file}: ${meta.width}x${meta.height} does not match the recorded ${spec.width}x${spec.height}`);
  }
  return { buf, meta };
}

async function main() {
  for (const job of JOBS) if (!job.name.startsWith("ai-")) throw new Error(`editorial outputs must be prefixed "ai-": ${job.name}`);
  fs.mkdirSync(OUT, { recursive: true });
  const cache = new Map();
  const manifest = {};
  let bytes = 0;

  for (const job of JOBS) {
    if (!cache.has(job.src)) cache.set(job.src, await loadVerified(job.src));
    const { buf, meta } = cache.get(job.src);
    const box = cropBox(meta, job.crop);
    const base = sharp(buf).extract(box);
    const widths = pickWidths(job.widths, box.width);

    for (const w of widths) {
      const resized = base.clone().resize({ width: w, withoutEnlargement: true });
      for (const [fmt, q] of Object.entries(QUALITY)) {
        const file = path.join(OUT, `${job.name}-${w}.${fmt}`);
        const pipe =
          fmt === "avif" ? resized.clone().avif({ quality: q, effort: 6 }) : fmt === "webp" ? resized.clone().webp({ quality: q }) : resized.clone().jpeg({ quality: q, mozjpeg: true, progressive: true });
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
      widths,
      color: hex,
      placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
      isPlaceholder: false,
      base: `ai-${job.src}`,
      source: SOURCES[job.src].file,
      crop: box,
    };
    console.log(`✓ ${job.name} ${box.width}x${box.height} (crop ${box.left},${box.top}) → ${widths.join(", ")}`);
  }

  const ts = `/* Generated by scripts/build-editorial-images.mjs — do not edit by hand. */
import type { ImageEntry } from "./images";

/** AI-generated editorial concept images (owner-supplied, see ASSET_LICENSES.md). Always label them in context. */
export interface EditorialImageEntry extends ImageEntry {
  /** full-frame entry for the same source image */
  base: string;
  /** owner-supplied source file (see scripts/editorial-sources.json for SHA-256) */
  source: string;
  crop: { left: number; top: number; width: number; height: number };
}

export const EDITORIAL_IMAGES = ${JSON.stringify(manifest, null, 2)} as const satisfies Record<string, EditorialImageEntry>;

export type EditorialImageName = keyof typeof EDITORIAL_IMAGES;
`;
  fs.writeFileSync(MANIFEST, ts);
  console.log(`wrote ${path.relative(ROOT, MANIFEST)}; image bytes ${(bytes / 1024).toFixed(1)} KB`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
