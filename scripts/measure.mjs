#!/usr/bin/env node
/**
 * Measures the static export in ./out: compressed size of the JS each page loads up front,
 * the deferred three.js chunk, CSS, fonts and images. Run after `pnpm build`.
 *   node scripts/measure.mjs
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "out");
const gz = (b) => zlib.gzipSync(b, { level: 9 }).length;
const br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const kb = (n) => (n / 1024).toFixed(1) + " KB";

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}

function pageAssets(htmlFile) {
  const html = fs.readFileSync(htmlFile, "utf8");
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((m) => m[1]);
  const css = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((m) => m[1]);
  return { html, scripts: [...new Set(scripts)], css: [...new Set(css)] };
}

const report = { pages: {}, chunks: {} };
for (const page of ["en/index.html", "ar/index.html", "en/rooms/index.html", "en/rooms/sea-suite/index.html", "en/gallery/index.html", "en/explore/index.html", "en/stay/index.html"]) {
  const file = path.join(OUT, page);
  const { html, scripts, css } = pageAssets(file);
  let raw = 0, g = 0, b = 0;
  for (const s of scripts) {
    const buf = fs.readFileSync(path.join(OUT, s));
    raw += buf.length; g += gz(buf); b += br(buf);
  }
  let cssG = 0;
  for (const c of css) cssG += gz(fs.readFileSync(path.join(OUT, c)));
  report.pages[page] = { scripts: scripts.length, jsRaw: raw, jsGzip: g, jsBrotli: b, cssGzip: cssG, htmlGzip: gz(Buffer.from(html)) };
}

// the deferred 3D chunk is the JS file that contains three.js' WebGLRenderer but is not loaded up front
const initial = new Set(Object.keys(report.pages).flatMap((p) => pageAssets(path.join(OUT, p)).scripts.map((s) => path.join(OUT, s))));
const jsFiles = walk(path.join(OUT, "_next")).filter((f) => f.endsWith(".js"));
const deferred = jsFiles.filter((f) => !initial.has(f));
const three = deferred.filter((f) => /WebGLRenderer|THREE\./.test(fs.readFileSync(f, "utf8")));
report.chunks.deferred3D = three.map((f) => {
  const buf = fs.readFileSync(f);
  return { file: path.relative(OUT, f), raw: buf.length, gzip: gz(buf), brotli: br(buf) };
});

const imgs = walk(path.join(OUT, "images"));
const byExt = {};
for (const f of imgs) {
  const ext = path.extname(f).slice(1);
  byExt[ext] = (byExt[ext] || 0) + fs.statSync(f).size;
}
report.images = { files: imgs.length, bytesByFormat: byExt };
const fonts = walk(path.join(OUT, "_next")).filter((f) => /\.(woff2?|ttf)$/.test(f));
report.fonts = { files: fonts.length, bytes: fonts.reduce((s, f) => s + fs.statSync(f).size, 0) };
report.total = { bytes: walk(OUT).reduce((s, f) => s + fs.statSync(f).size, 0) };

console.log("Page                            | scripts | JS raw    | JS gzip  | JS brotli | CSS gzip");
for (const [p, r] of Object.entries(report.pages)) {
  console.log(`${p.padEnd(31)} | ${String(r.scripts).padEnd(7)} | ${kb(r.jsRaw).padEnd(9)} | ${kb(r.jsGzip).padEnd(8)} | ${kb(r.jsBrotli).padEnd(9)} | ${kb(r.cssGzip)}`);
}
for (const c of report.chunks.deferred3D) console.log(`deferred 3D chunk ${c.file}: raw ${kb(c.raw)}, gzip ${kb(c.gzip)}, brotli ${kb(c.brotli)}`);
console.log(`images: ${report.images.files} files`, Object.fromEntries(Object.entries(byExt).map(([k, v]) => [k, kb(v)])));
console.log(`fonts: ${report.fonts.files} files, ${kb(report.fonts.bytes)}; whole export ${(report.total.bytes / 1024 / 1024).toFixed(2)} MB`);
if (process.argv.includes("--json")) console.log(JSON.stringify(report, null, 2));
