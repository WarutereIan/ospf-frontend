/**
 * Finds Playwright: the project's own (if installed), else PLAYWRIGHT_MODULE,
 * else a global install (npm i -g playwright). Used by the help screenshots,
 * the PDF builder and the end-to-end test.
 */
import { createRequire } from "node:module";
import path from "node:path";
import { execSync } from "node:child_process";

const require = createRequire(import.meta.url);

function tryLoad(id) {
  try {
    return require(id);
  } catch {
    return null;
  }
}

function globalRoot() {
  try {
    return execSync("npm root -g", { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

export function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    "playwright",
    "/opt/node-tools/node_modules/playwright",
    globalRoot() && path.join(globalRoot(), "playwright"),
  ].filter(Boolean);
  for (const c of candidates) {
    const m = tryLoad(c);
    if (m?.chromium) return m;
  }
  throw new Error("Playwright not found. Install it (npm i -D playwright, or npm i -g playwright) or set PLAYWRIGHT_MODULE.");
}
