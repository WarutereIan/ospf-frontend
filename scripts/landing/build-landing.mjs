#!/usr/bin/env node
/**
 * Renders public/landing-page.html (the static page served at /) from
 * scripts/landing/landing.template.html and the "landing" locale files, so the
 * copy lives in src/i18n/locales/{en,sw}/landing.ts like every other string.
 * Both languages are in the page; public/landing.js shows one (saved choice,
 * else the phone's language) and the EN | SW switch changes it.
 *
 *   npm run build:landing        (also runs before `npm run build`)
 *
 * Optional: VITE_SUPPORT_PHONE (from the environment or .env) adds "Call …".
 * Needs Node ≥ 22.18 (loads the .ts locale files with built-in type stripping).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const load = async (lang) => (await import(pathToFileURL(join(root, `src/i18n/locales/${lang}/landing.ts`)).href)).default;
const en = await load("en");
const sw = await load("sw");

function envPhone() {
  if (process.env.VITE_SUPPORT_PHONE) return process.env.VITE_SUPPORT_PHONE.trim();
  for (const f of [".env.production", ".env"]) {
    const p = join(root, f);
    if (!existsSync(p)) continue;
    const m = readFileSync(p, "utf8").match(/^VITE_SUPPORT_PHONE=(.*)$/m);
    if (m && m[1].trim()) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return "";
}
const phone = envPhone();
const USSD = "*789*3030#";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const get = (tree, key) => key.split(".").reduce((n, k) => (n == null ? undefined : n[k]), tree);
const vars = (s) => String(s).replace(/\{code\}/g, USSD).replace(/\{phone\}/g, phone);
function pick(lang, key) {
  const v = get(lang === "sw" ? sw : en, key) ?? get(en, key);
  if (typeof v !== "string") throw new Error(`landing: missing key ${key}`);
  return vars(v);
}
/** Both languages; CSS shows the active one. */
const both = (key) => `<span lang="en">${esc(pick("en", key))}</span><span lang="sw">${esc(pick("sw", key))}</span>`;

const check =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
const ussdItems = ["en", "sw"]
  .map((l) => `<ol lang="${l}">${pick(l, "ussd.items").split("|").map((i) => `<li>${esc(i)}</li>`).join("")}</ol>`)
  .join("");
const buyersContact = phone
  ? `<a class="btn btn-primary" href="tel:${esc(phone.replace(/\s+/g, ""))}">${both("join.callUs")}</a>`
  : `<a class="btn btn-outline" href="/register">${both("join.contact")}</a>`;

let html = readFileSync(join(root, "scripts/landing/landing.template.html"), "utf8");
html = html
  .replace(/\{\{attr:([\w.]+)\}\}/g, (_, k) => esc(pick("en", k)))
  .replace("{{ussdItems}}", ussdItems)
  .replace("{{buyersContact}}", buyersContact)
  .replace(/\{\{check\}\}/g, check)
  .replace(/\{\{([\w.]+)\}\}/g, (_, k) => both(k));
// The Kiswahili title/description for landing.js to swap in.
html = html.replace(
  '<html lang="en" data-lang="en">',
  `<html lang="en" data-lang="en" data-title-sw="${esc(pick("sw", "meta.title"))}" data-title-en="${esc(pick("en", "meta.title"))}">`,
);
if (/\{\{/.test(html)) throw new Error("landing: unreplaced placeholder");
writeFileSync(join(root, "public/landing-page.html"), html);
console.log(`public/landing-page.html written (${(html.length / 1024).toFixed(1)} KB)${phone ? "" : " — no VITE_SUPPORT_PHONE: buyers see the How to join link"}`);
