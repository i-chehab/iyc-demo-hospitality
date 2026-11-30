/**
 * Derivative checks for the owner-supplied AI editorial images (Node-side, no browser):
 * every manifest width exists in every format, nothing is wider than its (cropped) native source,
 * aspect ratios are preserved, names cannot collide with the CGI pipeline, and no raw PNG is public.
 */
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { EDITORIAL_IMAGES } from "../src/generated/editorial-images";

const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public", "images");
const sources = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "editorial-sources.json"), "utf8")).sources as Record<string, { file: string; width: number; height: number }>;
const cgiManifest = fs.readFileSync(path.join(ROOT, "src", "generated", "images.ts"), "utf8");
const entries = Object.entries(EDITORIAL_IMAGES);

test("editorial entries are prefixed ai- and absent from the CGI manifest", () => {
  expect(entries.length).toBe(7);
  for (const [name] of entries) {
    expect(name.startsWith("ai-"), name).toBe(true);
    expect(cgiManifest.includes(`"${name}"`), `${name} in src/generated/images.ts`).toBe(false);
  }
});

test("derivatives exist in AVIF/WebP/JPEG, are never enlarged and keep the crop's aspect ratio", async () => {
  for (const [name, e] of entries) {
    const src = Object.values(sources).find((s) => s.file === e.source);
    expect(src, `${name}: unknown source ${e.source}`).toBeTruthy();
    expect(e.crop.left + e.crop.width).toBeLessThanOrEqual(src!.width);
    expect(e.crop.top + e.crop.height).toBeLessThanOrEqual(src!.height);
    expect([e.width, e.height]).toEqual([e.crop.width, e.crop.height]);
    for (const w of e.widths) {
      expect(w, `${name} ${w}w vs native ${e.width}`).toBeLessThanOrEqual(e.width);
      for (const fmt of ["avif", "webp", "jpg"]) {
        const file = path.join(PUBLIC, `${name}-${w}.${fmt}`);
        expect(fs.existsSync(file), file).toBe(true);
        const m = await sharp(file).metadata();
        expect(m.width, file).toBe(w);
        expect(Math.abs((m.height ?? 0) - Math.round((w * e.height) / e.width)), `${file} height`).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("no stray ai- files and no raw source PNGs in public delivery", () => {
  const expected = entries.flatMap(([n, e]) => e.widths.flatMap((w) => ["avif", "webp", "jpg"].map((f) => `${n}-${w}.${f}`)));
  const actual = fs.readdirSync(PUBLIC).filter((f) => f.startsWith("ai-"));
  expect(actual.sort()).toEqual(expected.sort());
  const pngs = (fs.readdirSync(path.join(ROOT, "public"), { recursive: true }) as string[]).filter((f) => f.endsWith(".png")).map((f) => path.basename(f));
  for (const s of Object.values(sources)) expect(pngs, s.file).not.toContain(s.file);
});
