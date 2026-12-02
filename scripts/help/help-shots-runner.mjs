/**
 * Annotated screenshots of a running web app, for help guides.
 * (From the help-guides skill's runner; adapted for OFSP Marketplace: every
 * shot is taken once per UI language, a viewport may set its own
 * deviceScaleFactor, and Playwright is found by scripts/help/playwright.mjs.)
 *
 *   node help-shots-runner.mjs --config help-shots.config.mjs [--only id,id] [--lang en,sw] [--base http://localhost:3000]
 *
 * Per language the config's `outDir(lang)` / `manifest(lang)` / `publicPath(lang)`
 * may be functions; `setLanguage(page, lang)` switches the UI.
 *
 * The config (an ES module, default export) describes the app; the runner
 * drives Playwright, crops to what each step talks about, records numbered
 * marks as boxes (percent of the picture), saves WebP (sharp, else Pillow,
 * else PNG) and writes a JSON manifest:
 *
 *   { "<id>": { "src": "/help/shots/<id>.webp", "width": 1280, "height": 800,
 *               "marks": [{ "n": 1, "x": 4.6, "y": 12.7, "w": 90.8, "h": 9.6 }] } }
 *
 * Config shape (see references/screenshots.md for a full example):
 *   export default {
 *     base: 'http://localhost:3000',
 *     outDir: 'public/help/shots',          // relative to the config file's folder
 *     publicPath: '/help/shots',
 *     manifest: 'src/help/shots.json',
 *     viewports: { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true } },
 *     context: { locale: 'en-GB', timezoneId: 'Europe/London' },   // optional extra context options
 *     css: '.devtools-badge { display: none !important }',        // injected on every page
 *     async login(page, role, { base }) { … },                    // sign a role in
 *     async setup(ctx) { … }, async teardown(ctx) { … },          // optional, once per run
 *     shots: {                                                     // every shot, with its marks
 *       'orders-board': { marks: [1, 2, 3], about: 'The board: (1) rider, (2) fee, (3) Send out' },
 *     },
 *     recipes: {
 *       'orders-board': { viewport: 'desktop', role: 'manager', async run(page, ctx) {
 *           await page.goto(ctx.base + '/orders'); const card = page.locator('.card').first()
 *           return { crop: [card], marks: [[1, card.getByLabel('Rider')], [2, card.getByText(/collects/)], [3, card.getByRole('button', { name: 'Send out' })]] }
 *       } },
 *     },
 *   }
 *
 * A recipe returns { crop: Locator[], marks: [n, Locator|Locator[]][], pad?, fixed?, full?,
 * within?: Locator, maxWidth?: px, missing?: number[], why?: string, hide?: css }.
 * Marks must match the shot's declared marks (minus `missing`), or the shot fails.
 * Failed shots are left out of the manifest and reported, never faked.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const configPath = path.resolve(arg("--config") ?? "help-shots.config.mjs");
const configDir = path.dirname(configPath);
const config = (await import(pathToFileURL(configPath).href)).default;
const BASE = (arg("--base") ?? config.base ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const LANGS = (arg("--lang") ?? (config.languages ?? ["en"]).join(","))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const ONLY = arg("--only")
  ?.split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const perLang = (v, lang, d) => (typeof v === "function" ? v(lang) : (v ?? d));
let OUT_DIR, PUBLIC, MANIFEST;
function useLang(lang) {
  OUT_DIR = path.resolve(configDir, perLang(config.outDir, lang, "public/help/shots"));
  PUBLIC = perLang(config.publicPath, lang, "/help/shots").replace(/\/$/, "");
  MANIFEST = path.resolve(configDir, perLang(config.manifest, lang, "src/help/shots.json"));
}
const MAX_WIDTH = config.maxWidth ?? 1280;
const TARGET_BYTES = config.targetBytes ?? 80_000;
const DEBUG = process.env.HELP_SHOTS_DEBUG;

const require = createRequire(path.join(configDir, "package.json"));
const { loadPlaywright } = await import(new URL("./playwright.mjs", import.meta.url).href);
const { chromium } = loadPlaywright();

// ---------------------------------------------------------------- pages
let browser;
const pages = new Map();
let LANG = "en";
async function pageFor(viewportName, role) {
  const key = `${LANG}:${viewportName}:${role ?? "guest"}`;
  if (pages.has(key)) return pages.get(key);
  const vp = config.viewports?.[viewportName];
  if (!vp) throw new Error(`unknown viewport "${viewportName}"`);
  const { width, height, deviceScaleFactor = 2, ...rest } = vp;
  const extra = config.contextFor ? await config.contextFor(role, { base: BASE, lang: LANG }) : {};
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor,
    colorScheme: "light",
    reducedMotion: "reduce",
    ...config.context,
    ...rest,
    ...extra,
  });
  if (config.css) {
    await context.addInitScript((css) => {
      const add = () => {
        if (document.getElementById("help-shots-css")) return;
        const style = document.createElement("style");
        style.id = "help-shots-css";
        style.textContent = css;
        document.head.appendChild(style);
      };
      if (document.head) add();
      else document.addEventListener("DOMContentLoaded", add);
    }, config.css);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on("dialog", (d) => void d.dismiss());
  if (role && config.login) await config.login(page, role, { base: BASE, lang: LANG });
  if (config.setLanguage) await config.setLanguage(page, LANG, { base: BASE, role });
  pages.set(key, page);
  return page;
}

// ---------------------------------------------------------------- capture
const rectOf = async (loc) => {
  try {
    await loc.first().waitFor({ state: "attached", timeout: 6000 });
  } catch {
    throw new Error(`not found: ${String(loc)}`);
  }
  return rectOfFound(loc);
};
const rectOfFound = (loc) =>
  loc.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
function union(rects) {
  const x1 = Math.min(...rects.map((r) => r.x));
  const y1 = Math.min(...rects.map((r) => r.y));
  const x2 = Math.max(...rects.map((r) => r.x + r.w));
  const y2 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/**
 * `fixed`: keep the viewport (app shells, dialogs). Otherwise scroll to the
 * top and grow the viewport until the crop fits below sticky bars.
 */
async function capture(
  page,
  {
    crop,
    marks,
    pad = 16,
    fixed = false,
    full = false,
    maxWidth,
    within,
    bottomRoom = 140,
  },
) {
  await page.evaluate(() => document.fonts?.ready);
  await page.evaluate(() => {
    const el = document.activeElement;
    if (el && el !== document.body) el.blur();
  });
  const vp = page.viewportSize();
  let clip;
  if (full) {
    clip = { x: 0, y: 0, width: vp.width, height: vp.height };
  } else {
    let box;
    if (fixed) {
      await crop[0]
        .first()
        .evaluate((el) => el.scrollIntoView({ block: "nearest" }));
      box = union(await Promise.all(crop.map(rectOf)));
    } else {
      const measure = async () => {
        await page.evaluate(() => {
          window.scrollTo(0, 0);
          for (const el of document.querySelectorAll("*"))
            if (el.scrollTop) el.scrollTop = 0;
        });
        return union(await Promise.all(crop.map(rectOf)));
      };
      for (let i = 0; i < 6; i++) {
        box = await measure();
        const need = Math.ceil(box.y + box.h + pad + bottomRoom);
        if (need > page.viewportSize().height) {
          await page.setViewportSize({
            width: vp.width,
            height: Math.min(need + 40, 6000),
          });
          await page.waitForTimeout(400);
          continue;
        }
        await page.waitForTimeout(400);
        const again = await measure();
        if (Math.abs(again.y - box.y) < 1 && Math.abs(again.h - box.h) < 1)
          break;
        box = again;
      }
    }
    const now = page.viewportSize();
    if (maxWidth && box.w > maxWidth) box = { ...box, w: maxWidth };
    const x = Math.max(0, Math.floor(box.x - pad));
    const y = Math.max(0, Math.floor(box.y - pad));
    clip = {
      x,
      y,
      width: Math.min(now.width, Math.ceil(box.x + box.w + pad)) - x,
      height: Math.min(now.height, Math.ceil(box.y + box.h + pad)) - y,
    };
    if (within) {
      const w = await rectOf(within);
      const x2 = Math.min(clip.x + clip.width, Math.floor(w.x + w.w));
      const y2 = Math.min(clip.y + clip.height, Math.floor(w.y + w.h));
      clip.x = Math.max(clip.x, Math.ceil(w.x));
      clip.y = Math.max(clip.y, Math.ceil(w.y));
      clip.width = x2 - clip.x;
      clip.height = y2 - clip.y;
    }
  }
  await page.waitForTimeout(250);
  const boxes = [];
  for (const [n, loc] of marks) {
    const r = union(
      await Promise.all((Array.isArray(loc) ? loc : [loc]).map(rectOf)),
    );
    const pct = (v, total) =>
      Math.round(Math.min(100, Math.max(0, (v / total) * 100)) * 10) / 10;
    const x1 = pct(r.x - clip.x, clip.width);
    const y1 = pct(r.y - clip.y, clip.height);
    const x2 = pct(r.x + r.w - clip.x, clip.width);
    const y2 = pct(r.y + r.h - clip.y, clip.height);
    if (x2 - x1 <= 0 || y2 - y1 <= 0)
      throw new Error(`mark ${n} is outside the crop`);
    boxes.push({
      n,
      x: x1,
      y: y1,
      w: Math.round((x2 - x1) * 10) / 10,
      h: Math.round((y2 - y1) * 10) / 10,
    });
  }
  const png = await page.screenshot({
    clip,
    animations: "disabled",
    caret: "hide",
  });
  if (!fixed && !full) await page.setViewportSize(vp);
  return { png, marks: boxes };
}

// ---------------------------------------------------------------- images
let sharp = null;
try {
  sharp = require("sharp");
} catch {
  sharp = null;
}
const PILLOW =
  !sharp &&
  spawnSync(
    "python3",
    ["-c", "from PIL import features; print(features.check('webp'))"],
    { encoding: "utf8" },
  ).stdout?.trim() === "True";
const EXT = sharp || PILLOW ? "webp" : "png";
const PY_WEBP = `
import sys, io
from PIL import Image
src, out, max_w, target = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = Image.open(src).convert('RGB')
if im.width > max_w:
    im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
for q in (80, 74, 68, 60, 52):
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6); data = buf.getvalue()
    if len(data) <= target: break
open(out, 'wb').write(data)
print(im.width, im.height, len(data))
`;
async function saveImage(id, png) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const out = path.join(OUT_DIR, `${id}.${EXT}`);
  if (sharp) {
    let img = sharp(png);
    if ((await img.metadata()).width > MAX_WIDTH)
      img = img.resize({ width: MAX_WIDTH });
    let buf;
    for (const quality of [80, 74, 68, 60, 52]) {
      buf = await img.clone().webp({ quality }).toBuffer();
      if (buf.length <= TARGET_BYTES) break;
    }
    fs.writeFileSync(out, buf);
    const m = await sharp(buf).metadata();
    return { width: m.width, height: m.height, bytes: buf.length };
  }
  if (PILLOW) {
    const tmp = path.join(os.tmpdir(), `help-shot-${id}-${process.pid}.png`);
    fs.writeFileSync(tmp, png);
    const r = spawnSync(
      "python3",
      ["-c", PY_WEBP, tmp, out, String(MAX_WIDTH), String(TARGET_BYTES)],
      { encoding: "utf8" },
    );
    fs.unlinkSync(tmp);
    if (r.status !== 0) throw new Error(`webp conversion failed: ${r.stderr}`);
    const [width, height, bytes] = r.stdout.trim().split(/\s+/).map(Number);
    return { width, height, bytes };
  }
  fs.writeFileSync(out, png);
  return {
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
    bytes: png.length,
  };
}

// ---------------------------------------------------------------- main
const shots = config.shots ?? {};
const ids = Object.keys(shots);
const wanted = ONLY ?? ids;
const unknown = wanted.filter((id) => !ids.includes(id));
if (unknown.length) throw new Error(`unknown shot ids: ${unknown.join(", ")}`);
const ctx = { base: BASE, pageFor, state: {}, lang: "en" };
const made = [];
const failed = [];
const notes = [];
browser = await chromium.launch();
try {
  if (config.setup) await config.setup(ctx);
  for (const lang of LANGS) {
    LANG = lang;
    ctx.lang = lang;
    useLang(lang);
    const manifest = ONLY && fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
    console.log(`\n— ${lang} —`);
    try {
      for (const id of wanted) {
        const recipe = config.recipes?.[id];
        if (!recipe) {
          failed.push([`${lang}:${id}`, "no recipe"]);
          delete manifest[id];
          continue;
        }
        const started = Date.now();
        try {
          const page = await pageFor(recipe.viewport, recipe.role);
          const vp0 = config.viewports[recipe.viewport];
          await page.setViewportSize({ width: vp0.width, height: vp0.height });
          await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
          const spec = await recipe.run(page, ctx);
          const target = spec.page ?? page;
          if (spec.hide) await target.addStyleTag({ content: spec.hide });
          const { png, marks } = await capture(target, {
            ...spec,
            fixed: spec.fixed ?? recipe.fixed ?? false,
          });
          if (spec.after) await spec.after().catch(() => {});
          if (DEBUG) {
            fs.mkdirSync(DEBUG, { recursive: true });
            fs.writeFileSync(path.join(DEBUG, `${lang}-${id}.png`), png);
            fs.writeFileSync(path.join(DEBUG, `${lang}-${id}.json`), JSON.stringify(marks));
          }
          const skipped = spec.missing ?? [];
          const expected = (shots[id].marks ?? []).filter((n) => !skipped.includes(n));
          const got = marks.map((m) => m.n);
          if (expected.join() !== got.join())
            throw new Error(`marks ${got.join(",") || "(none)"} do not match the declared marks (${expected.join(",")})`);
          if (skipped.length) notes.push([`${lang}:${id}`, `without mark ${skipped.join(", ")}: ${spec.why ?? ""}`]);
          const image = await saveImage(id, png);
          manifest[id] = { src: `${PUBLIC}/${id}.${EXT}`, width: image.width, height: image.height, marks };
          made.push(`${lang}:${id}`);
          console.log(`✓ ${id.padEnd(28)} ${image.width}×${image.height} ${(image.bytes / 1024).toFixed(0)} KB (${((Date.now() - started) / 1000).toFixed(0)} s)`);
        } catch (error) {
          if (DEBUG) {
            fs.mkdirSync(DEBUG, { recursive: true });
            for (const [i, p] of [...pages.values()].entries()) {
              await p.screenshot({ path: path.join(DEBUG, `fail-${lang}-${id}-${i}.png`) }).catch(() => {});
            }
          }
          failed.push([`${lang}:${id}`, error.message.split("\n")[0]]);
          delete manifest[id];
          console.log(`✗ ${id.padEnd(28)} ${error.message.split("\n")[0]}`);
          // A failed recipe can leave a sheet open: start that page afresh next time.
          for (const [k, p] of [...pages.entries()]) {
            if (k.startsWith(`${lang}:${recipe.viewport}:${recipe.role ?? "guest"}`)) {
              await p.keyboard.press("Escape").catch(() => {});
            }
          }
        }
      }
    } finally {
      const ordered = Object.fromEntries(ids.filter((id) => manifest[id]).map((id) => [id, manifest[id]]));
      fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
      fs.writeFileSync(MANIFEST, JSON.stringify(ordered, null, 2) + "\n");
      console.log(`→ ${path.relative(process.cwd(), MANIFEST)} (${Object.keys(ordered).length} shots)`);
    }
  }
} finally {
  if (config.teardown) await config.teardown(ctx).catch(() => {});
  await browser.close();
}
console.log(`\n${made.length} made, ${failed.length} failed`);
for (const [id, why] of failed) console.log(`  failed  ${id}: ${why}`);
for (const [id, why] of notes) console.log(`  note    ${id}: ${why}`);
if (EXT !== "webp") console.log("note: no WebP encoder (sharp or Pillow); saved PNG files");
if (failed.length) process.exitCode = 1;
