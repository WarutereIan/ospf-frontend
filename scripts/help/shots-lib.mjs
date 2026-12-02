/**
 * Helpers for the help screenshot recipes (scripts/help/shots.config.mjs):
 * the app's own words per language (from the locale files, so a recipe finds
 * "Accept order" and "Kubali agizo" alike), an API client that signs in once
 * per role and reuses the browser session, and small Playwright shortcuts.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "../..");

// ---------------------------------------------------------------- words
async function loadLocale(lang) {
  const dir = path.join(ROOT, "src/i18n/locales", lang);
  const out = {};
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".ts") || f === "index.ts") continue;
    out[f.replace(/\.ts$/, "")] = (await import(pathToFileURL(path.join(dir, f)).href)).default;
  }
  return out;
}
function merge(a, b) {
  if (typeof a !== "object" || a === null) return b ?? a;
  const out = { ...a };
  for (const [k, v] of Object.entries(b ?? {})) out[k] = typeof v === "object" && v !== null && !("other" in v) ? merge(a[k], v) : v;
  return out;
}
const EN = await loadLocale("en");
const SW = merge(EN, await loadLocale("sw"));
export const WORDS = { en: EN, sw: SW };

/** The app's text for `key` in `lang` ({vars} filled when given). */
export function word(lang, key, vars) {
  let node = WORDS[lang];
  for (const part of key.split(".")) node = node?.[part];
  if (node && typeof node === "object" && "other" in node) node = node.other;
  if (typeof node !== "string") throw new Error(`no text for ${key}`);
  return vars ? node.replace(/\{(\w+)\}/g, (m, n) => (n in vars ? String(vars[n]) : m)) : node;
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A RegExp for the text of `key`: placeholders match anything. */
export function rx(lang, key, { exact = false } = {}) {
  const parts = word(lang, key).split(/\{\w+\}/).map(esc);
  const body = parts.join(".+?");
  return new RegExp(exact ? `^\\s*${body}\\s*$` : body, "i");
}

// ---------------------------------------------------------------- sessions and API
export const STATE_DIR = path.join(ROOT, "node_modules/.cache/help-shots");

export function stateFile(base, role) {
  const h = crypto.createHash("sha1").update(base).digest("hex").slice(0, 8);
  return path.join(STATE_DIR, `${h}-${role}.json`);
}

export function accessToken(base, role) {
  const f = stateFile(base, role);
  if (!fs.existsSync(f)) return null;
  const s = JSON.parse(fs.readFileSync(f, "utf8"));
  return s.cookies?.find((c) => c.name === "access_token")?.value ?? null;
}

export class Api {
  constructor(apiBase, base) {
    this.apiBase = apiBase.replace(/\/$/, "");
    this.base = base;
  }
  /** Sign in through the API only (accounts the browser never uses). */
  async loginAs(role, identifier, password) {
    this.tokens ??= {};
    if (this.tokens[role]) return this.tokens[role];
    const r = await fetch(`${this.apiBase}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: identifier, password }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`login ${identifier} → ${r.status}`);
    this.tokens[role] = j.data?.accessToken ?? j.accessToken;
    return this.tokens[role];
  }
  async call(role, method, p, body, { ok = true } = {}) {
    const token = this.tokens?.[role] ?? accessToken(this.base, role);
    if (!token) throw new Error(`no session for ${role} (sign-in first)`);
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const r = await fetch(this.apiBase + p, {
      method,
      headers: { ...(isForm ? {} : { "content-type": "application/json" }), authorization: `Bearer ${token}` },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const text = await r.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    if (!r.ok) {
      const msg = `${method} ${p} → ${r.status} ${JSON.stringify(json).slice(0, 300)}`;
      if (ok) throw new Error(msg);
      return { error: msg, status: r.status, body: json };
    }
    return json && typeof json === "object" && "data" in json ? json.data : json;
  }
  get(role, p) {
    return this.call(role, "GET", p);
  }
  post(role, p, body, opts) {
    return this.call(role, "POST", p, body ?? {}, opts);
  }
  put(role, p, body, opts) {
    return this.call(role, "PUT", p, body ?? {}, opts);
  }
  patch(role, p, body, opts) {
    return this.call(role, "PATCH", p, body ?? {}, opts);
  }
}

/** Lists come back as arrays or as { items | data | orders | … }. */
export function list(x) {
  if (Array.isArray(x)) return x;
  if (!x || typeof x !== "object") return [];
  for (const k of ["items", "data", "results", "orders", "listings", "requests", "schedules", "bookings", "rows", "users", "negotiations", "rfqs", "transactions", "batches", "products"]) {
    if (Array.isArray(x[k])) return x[k];
  }
  return [];
}

/** A fake but valid-looking M-Pesa code, new each time (codes can be used once). */
export function mpesaCode() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "S";
  for (let i = 0; i < 9; i++) s += a[crypto.randomInt(a.length)];
  return s;
}

/** A tiny real PDF (a one-line specification), for request documents. */
export function samplePdf(title = "Kabode specification") {
  const content = `BT /F1 18 Tf 72 720 Td (${title}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

// ---------------------------------------------------------------- dates
/** YYYY-MM-DD in Nairobi, `days` from today. */
export function nairobiDate(days = 0) {
  const d = new Date(Date.now() + days * 86400000 + 3 * 3600000);
  return d.toISOString().slice(0, 10);
}
