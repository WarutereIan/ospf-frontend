#!/usr/bin/env node
/**
 * Regenerates src/help/ussd-screens.{en,sw}.json from the backend's real USSD screens.
 *
 *   BACKEND_DIR=/path/to/backend npm run help:ussd
 *
 * Uses the backend's own ts-node (transpile only). Screens the backend does
 * not have yet are kept from the API contract and listed under "pending".
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const backend = path.resolve(process.env.BACKEND_DIR ?? path.join(root, "../be-run-audit3"));
if (!fs.existsSync(path.join(backend, "src/modules/ussd/ussd-screens.ts"))) {
  console.error(`No backend at ${backend}. Set BACKEND_DIR to the backend repository.`);
  process.exit(1);
}
const r = spawnSync("npx", ["ts-node", "-T", "-O", '{"module":"commonjs","esModuleInterop":true}', path.join(here, "ussd-screens.render.cts")], {
  cwd: backend,
  env: { ...process.env, BACKEND_DIR: backend },
  encoding: "utf8",
  maxBuffer: 10 * 1024 * 1024,
});
if (r.status !== 0) {
  console.error(r.stderr || r.stdout);
  process.exit(1);
}
const data = JSON.parse(r.stdout.trim().split("\n").pop());
const WANT = (await import(path.join(root, "src/help/types.ts"))).USSD_SCREENS;
const result = { pending: data.pending, en: {}, sw: {} };
for (const lang of ["en", "sw"]) {
  for (const id of WANT) {
    if (!data.screens[lang][id]) throw new Error(`USSD screen ${id} (${lang}) was not rendered`);
    result[lang][id] = data.screens[lang][id];
  }
}
for (const lang of ["en", "sw"]) {
  const out = path.join(root, `src/help/ussd-screens.${lang}.json`);
  fs.writeFileSync(out, JSON.stringify({ pending: result.pending, screens: result[lang] }, null, 2) + "\n");
}
console.log(`src/help/ussd-screens.{en,sw}.json: ${WANT.length} screens × 2 languages` + (data.pending.length ? ` (from the contract, not yet in the backend: ${data.pending.join(", ")})` : ""));
