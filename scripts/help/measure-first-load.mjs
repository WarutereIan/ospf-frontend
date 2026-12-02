#!/usr/bin/env node
/**
 * First-load JavaScript of the sign-in screen and the farmer's Home, from a
 * Vite build made with `--manifest`:
 *
 *   VITE_API_BASE_URL=https://ofsp.jirani.store npx vite build --manifest
 *   node scripts/help/measure-first-load.mjs [distDir]
 *
 * Sign-in = the entry chunk and everything it imports statically.
 * Farmer Home = that plus the FarmerHome route chunk and its static imports.
 * Also reports the help chunks, which must load only when help is opened.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const dist = path.resolve(process.argv[2] ?? "dist");
const manifest = JSON.parse(fs.readFileSync(path.join(dist, ".vite/manifest.json"), "utf8"));
const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry);
const closure = (keys, seen = new Set()) => {
  for (const k of keys) {
    if (seen.has(k) || !manifest[k]) continue;
    seen.add(k);
    closure(manifest[k].imports ?? [], seen);
  }
  return seen;
};
const size = (keys) => {
  let raw = 0;
  let gz = 0;
  for (const k of keys) {
    const buf = fs.readFileSync(path.join(dist, manifest[k].file));
    raw += buf.length;
    gz += zlib.gzipSync(buf, { level: 9 }).length;
  }
  return { raw, gz };
};
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const login = closure([entryKey]);
const homeKey = Object.keys(manifest).find((k) => k.endsWith("pages/farmer/FarmerHome.tsx"));
const home = closure([entryKey, homeKey]);
const helpKeys = Object.keys(manifest).filter((k) => /src\/help\//.test(k) || /src\/pages\/help\//.test(k));
const rows = [
  ["Sign-in (entry + static imports)", size(login), login.size],
  ["Farmer Home (entry + FarmerHome)", size(home), home.size],
];
for (const [label, s, n] of rows) console.log(`${label.padEnd(36)} ${kb(s.raw).padStart(10)} raw  ${kb(s.gz).padStart(9)} gzip  (${n} files)`);
const leaked = helpKeys.filter((k) => home.has(k) || login.has(k));
if (helpKeys.length) {
  const s = size(helpKeys);
  console.log(`${"Help modules (lazy)".padEnd(36)} ${kb(s.raw).padStart(10)} raw  ${kb(s.gz).padStart(9)} gzip  (${helpKeys.length} chunks)`);
}
if (leaked.length) {
  console.log(`help code in first load: ${leaked.join(", ")}`);
  process.exitCode = 1;
}
console.log(JSON.stringify({ login: size(login), home: size(home) }));
