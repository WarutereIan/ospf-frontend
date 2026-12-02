#!/usr/bin/env node
/**
 * Generates docs/user-guides (markdown + PDF) from the same guide content the
 * app shows (src/help/content), so the printed guides never drift from the
 * in-app help.
 *
 *   npm run help:docs               # every guide, markdown + PDF
 *   npm run help:docs -- --no-pdf   # markdown only (no browser needed)
 *
 * For each role file it renders one HTML page in the help style (the app's
 * help.css, the drawn illustrations, the USSD screens and the annotated
 * screenshots with their numbered marks), prints it to PDF with Playwright,
 * and photographs each figure (marks included) for the markdown. Keeps the
 * existing file names; adds Kiswahili versions for every role.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const OUT = path.join(ROOT, "docs/user-guides");
const IMG = path.join(OUT, "images");
const NO_PDF = process.argv.includes("--no-pdf");
const require = createRequire(path.join(ROOT, "package.json"));

const types = await import(pathToFileURL(path.join(ROOT, "src/help/types.ts")).href);
const CONTENT = {
  en: (await import(pathToFileURL(path.join(ROOT, "src/help/content/en/index.ts")).href)).default,
  sw: (await import(pathToFileURL(path.join(ROOT, "src/help/content/sw/index.ts")).href)).default,
};
const SHOTS = {
  en: JSON.parse(fs.readFileSync(path.join(ROOT, "src/help/shots.en.json"), "utf8")),
  sw: JSON.parse(fs.readFileSync(path.join(ROOT, "src/help/shots.sw.json"), "utf8")),
};
const USSD = Object.fromEntries(["en", "sw"].map((l) => [l, JSON.parse(fs.readFileSync(path.join(ROOT, `src/help/ussd-screens.${l}.json`), "utf8")).screens]));
const HELP_WORDS = {
  en: (await import(pathToFileURL(path.join(ROOT, "src/i18n/locales/en/help.ts")).href)).default,
  sw: { ...(await import(pathToFileURL(path.join(ROOT, "src/i18n/locales/en/help.ts")).href)).default, ...(await import(pathToFileURL(path.join(ROOT, "src/i18n/locales/sw/help.ts")).href)).default },
};
const VALUES = { ussd: "*789*3030#" };

// ---------------------------------------------------------------- React components → HTML (Node)
async function loadComponent(file, exportName) {
  const ts = require("typescript");
  let js = ts.transpileModule(fs.readFileSync(path.join(ROOT, file), "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false },
  }).outputText;
  js = js
    .replace(/from ['"]react\/jsx-runtime['"]/g, `from '${pathToFileURL(require.resolve("react/jsx-runtime")).href}'`)
    .replace(/from ['"]react['"]/g, `from '${pathToFileURL(require.resolve("react")).href}'`)
    .replace(/^import .* from ['"]\.\/types(\.ts)?['"];?$/gm, "");
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "help-docs-")), "c.mjs");
  fs.writeFileSync(tmp, js);
  return (await import(pathToFileURL(tmp).href))[exportName];
}
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const HelpIllustration = await loadComponent("src/help/illustrations.tsx", "HelpIllustration");
const UssdScreen = await loadComponent("src/help/ussd.tsx", "UssdScreen");
const svgOf = (name) => renderToStaticMarkup(React.createElement(HelpIllustration, { name }));

// ---------------------------------------------------------------- the files (one per role and language)
const shared = (g) => (g.audience.includes("public") || g.audience.includes("everyone")) && g.category !== "ussd" && g.id !== "ussd-trouble";
const FILES = [
  { key: "USER_GUIDE_FARMER", role: "farmer", pick: (g) => (g.audience.includes("farmer") && g.category !== "ussd" && g.id !== "ussd-trouble") || shared(g) },
  { key: "USER_GUIDE_FARMER_USSD", role: "ussd", pick: (g) => g.category === "ussd" || g.id === "ussd-trouble" },
  { key: "USER_GUIDE_LEAD_FARMER", role: "lead", pick: (g) => g.category === "lead" },
  { key: "USER_GUIDE_BUYER", role: "buyer", pick: (g) => g.audience.includes("buyer") || shared(g) },
  { key: "USER_GUIDE_AGGREGATION_MANAGER", role: "centre", pick: (g) => g.audience.includes("centre") || shared(g) },
  { key: "USER_GUIDE_TRANSPORT_PROVIDER", role: "transporter", pick: (g) => g.audience.includes("transporter") || shared(g) },
  { key: "USER_GUIDE_INPUT_PROVIDER", role: "input", pick: (g) => g.audience.includes("input") || shared(g) },
  { key: "USER_GUIDE_EXTENSION_OFFICER", role: "officer", pick: (g) => g.audience.includes("officer") || shared(g) },
  { key: "USER_GUIDE_STAFF", role: "staff", pick: (g) => g.audience.includes("staff") || g.audience.includes("admin") || shared(g) },
];
const TITLES = {
  en: {
    farmer: ["Farmer guide", "For farmers who use OFSP Marketplace on a smartphone: answer orders, check you were paid, sell, book pickups, answer buyers."],
    ussd: ["Farmer USSD guide", "For farmers and lead farmers on any phone, without internet: dial *789*3030#. The screens are the real USSD texts."],
    lead: ["Lead farmer guide", "For lead farmers: checking group members' produce before buyers see it. Everything else is in the Farmer guide."],
    buyer: ["Buyer guide", "For processors, traders and other buyers: find, order, pay the farmer, collect or get delivery, and source with requests."],
    centre: ["Collection centre manager guide", "For managers of collection (aggregation) centres: receive and weigh, grade, release and hand over, stock and reports."],
    transporter: ["Transporter guide", "For transport providers: pickup trips farmers book, delivery jobs to buyers, and earnings."],
    input: ["Input provider guide", "For sellers of vines, fertiliser and tools: products, orders, customers and sales."],
    officer: ["Extension officer guide", "For county and ward extension officers: your area, farmers, quality, centres and advice to farmers."],
    staff: ["Staff and administrator guide", "For OFSP Marketplace office staff and administrators: accounts, groups, centres, messages, records; admin-only jobs."],
  },
  sw: {
    farmer: ["Mwongozo wa Mkulima", "Kwa wakulima wanaotumia OFSP Marketplace kwa simu janja: jibu maagizo, hakikisha umelipwa, uza, weka uchukuzi, jibu wanunuzi."],
    ussd: ["Mwongozo wa USSD kwa Mkulima", "Kwa wakulima na wakulima viongozi kwa simu yoyote, bila intaneti: piga *789*3030#. Skrini ni maandishi halisi ya USSD."],
    lead: ["Mwongozo wa Mkulima Kiongozi", "Kwa wakulima viongozi: kukagua mazao ya wanakikundi kabla wanunuzi hawajayaona. Mengine yote yako kwenye Mwongozo wa Mkulima."],
    buyer: ["Mwongozo wa Mnunuzi", "Kwa wasindikaji, wafanyabiashara na wanunuzi wengine: tafuta, agiza, mlipe mkulima, chukua au letewa, na tafuta mazao kwa maombi."],
    centre: ["Mwongozo wa Meneja wa Kituo cha Kukusanya", "Kwa mameneja wa vituo vya kukusanya: pokea na pima, panga daraja, toa na kabidhi, mzigo na ripoti."],
    transporter: ["Mwongozo wa Msafirishaji", "Kwa wasafirishaji: safari za uchukuzi wakulima wanaweka nafasi, kazi za kuleta kwa wanunuzi, na mapato."],
    input: ["Mwongozo wa Muuzaji wa Pembejeo", "Kwa wauzaji wa miche, mbolea na zana: bidhaa, maagizo, wateja na mauzo."],
    officer: ["Mwongozo wa Afisa Ugani", "Kwa maafisa ugani wa kaunti na wadi: eneo lako, wakulima, ubora, vituo na ushauri kwa wakulima."],
    staff: ["Mwongozo wa Wafanyakazi na Wasimamizi", "Kwa wafanyakazi wa ofisi ya OFSP Marketplace na wasimamizi: akaunti, vikundi, vituo, ujumbe, kumbukumbu; kazi za msimamizi tu."],
  },
};
const UI = {
  en: { contents: "Contents", draft: "", updated: "Made from the in-app help, December 2026.", related: "Related", careful: "Careful", tip: "Tip", note: "Good to know", step: "Step", inApp: "In the app: **More** → **How-to guides** (phones) or **Help** in the menu (computers). Kiswahili:", other: "English:" },
  sw: { contents: "Yaliyomo", draft: "> **Rasimu:** mwongozo huu wa Kiswahili ni rasimu inayosubiri kukaguliwa na mzungumzaji asilia. Toleo kamili ni la Kiingereza.", updated: "Umetengenezwa kutoka kwenye msaada wa programu, Desemba 2026.", related: "Inayohusiana", careful: "Tahadhari", tip: "Dokezo", note: "Vizuri kujua", step: "Hatua", inApp: "Kwenye programu: **Zaidi** → **Miongozo ya jinsi ya kufanya** (simu) au **Msaada** kwenye menyu (kompyuta). English:", other: "Kiingereza:" },
};

const fileOf = (key, lang) => `${key}${lang === "sw" ? ".sw" : ""}`;
/** Which file a guide lives in (its first file, for links between files). */
function homeFile(id, lang) {
  const g = CONTENT[lang].guides.find((x) => x.id === id);
  for (const f of FILES) if (f.pick(g)) return fileOf(f.key, lang);
  return fileOf("USER_GUIDE_FARMER", lang);
}

// ---------------------------------------------------------------- text
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function inlineHtml(t) {
  // Markup first, values after (the USSD code contains "*").
  return esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="help-ui">$1</strong>')
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\((\d)\)/g, '<span class="help-mark-ref">$1</span>')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => esc(VALUES[k] ?? ""));
}
function inlineMd(t) {
  return t
    .replace(/\((\d)\)/g, "**($1)**")
    .replace(/\{\{(\w+)\}\}/g, (_, k) => (VALUES[k] ?? "").replace(/\*/g, "\\*"));
}

// ---------------------------------------------------------------- HTML page
const helpCss = fs.readFileSync(path.join(ROOT, "src/help/help.css"), "utf8");
const fontFile = path.join(ROOT, "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2");
const PAGE_CSS = `
@font-face { font-family: "PJS"; src: url("${pathToFileURL(fontFile).href}") format("woff2"); font-weight: 200 800; }
:root { --foreground:#0F172A; --muted-foreground:#4B5563; --card:#fff; --border:#D1D5DB; --primary:#A84300; --brand-orange-tint:#FFF1E5; --muted:#F3F2EE;
  --success-tint:#E8F5E9; --success-ink:#14532D; --warning-tint:#FEF3C7; --warning-ink:#78350F; --info-tint:#DBEAFE; --info-ink:#1E3A8A; --input:#6B7280; --ring:#A84300; }
html { background:#FAF9F6; }
body { margin:0; font-family: "PJS", system-ui, sans-serif; color:#0F172A; }
.doc { max-width: 52rem; margin: 0 auto; padding: 28px 24px 48px; }
.doc-head { display:grid; grid-template-columns: 1fr 13rem; gap: 1.5rem; align-items:center; padding: 1.25rem 1.5rem; border:1px solid #D1D5DB; border-radius: 0.75rem; background:#fff; }
.doc-head h1 { margin:0 0 .3rem; font-size: 1.75rem; } .doc-head p { margin:0; color:#4B5563; } .doc-head .brand { color:#A84300; font-weight:700; margin-bottom:.4rem; }
.toc { margin: 1.25rem 0 0; padding: 1rem 1.5rem; border:1px solid #D1D5DB; border-radius: .75rem; background:#fff; columns: 2; column-gap: 2rem; }
.toc h2 { column-span: all; margin: 0 0 .5rem; font-size: 1.1rem; } .toc h3 { break-after: avoid; margin: .5rem 0 .2rem; font-size: .95rem; color:#A84300; }
.toc ol { margin: 0 0 .4rem; padding-left: 1.1rem; } .toc a { color:#0F172A; text-decoration:none; } .toc li { font-size: .92rem; margin:.1rem 0; break-inside: avoid; }
.cat { margin-top: 2rem; } .cat > h2 { font-size: 1.35rem; margin: 0 0 .25rem; color:#A84300; border-bottom: 2px solid #E67E00; padding-bottom: .25rem; }
.cat > p { margin: 0 0 1rem; color:#4B5563; }
.guide-wrap { margin: 1.25rem 0 1.75rem; } .help-root .help-guide-title { font-size: 1.3rem; }
.help-figure-shot { max-width: 17rem; } .help-step.is-wide .help-figure-shot, .help-point.is-wide .help-figure-shot { max-width: none; }
.help-guide-hero { max-width: 10rem; } .help-step, .help-point { break-inside: avoid; }
.related { font-size: .92rem; color:#4B5563; } .related a { color:#A84300; }
@page { size: A4; margin: 14mm 12mm; }
@media print { .doc { padding: 0; } .cat { break-before: auto; } .guide-wrap { break-inside: auto; } }
`;

/**
 * PDFs embed JPEG as it is but re-encode WebP losslessly, so the printed guides
 * use JPEG copies of the screenshots (made once per run, in a temp folder).
 */
const JPEG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "help-docs-jpg-"));
function pdfImage(webp) {
  const out = path.join(JPEG_DIR, path.relative(path.join(ROOT, "src/help"), webp).replace(/[\\/]/g, "__").replace(/\.webp$/, ".jpg"));
  if (!fs.existsSync(out)) {
    const r = spawnSync("python3", ["-c", "import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nw=min(im.width, 640 if im.width<im.height*1.3 else 1100)\nim=im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)\nim.save(sys.argv[2],'JPEG',quality=72,optimize=True)", webp, out]);
    if (r.status !== 0) return webp;
  }
  return out;
}

function shotHtml(lang, f) {
  const s = SHOTS[lang][f.id] ?? SHOTS.en[f.id];
  const srcLang = SHOTS[lang][f.id] ? lang : "en";
  if (!s) return `<p class="help-figure-missing">${esc(f.alt)}</p>`;
  const file = pdfImage(path.join(ROOT, "src/help", s.src));
  const marks = s.marks
    .map((m) => `<span class="help-shot-box" style="left:${m.x}%;top:${m.y}%;width:${m.w}%;height:${m.h}%"></span><span class="help-shot-mark" style="left:${m.x}%;top:${m.y}%">${m.n}</span>`)
    .join("");
  const wide = s.width > s.height * 1.3;
  return `<figure class="help-figure help-figure-shot" data-fig="${srcLang}/${f.id}" ${wide ? 'data-wide="1"' : ""}><div class="help-shot"><img src="${pathToFileURL(file).href}" width="${s.width}" height="${s.height}" alt="${esc(f.alt)}">${marks}</div></figure>`;
}
function figureHtml(lang, f, cls = "") {
  if (!f) return "";
  if (f.kind === "illustration") return `<figure class="help-figure help-figure-ill ${cls}"><div class="help-ill" role="img" aria-label="${esc(f.alt)}">${svgOf(f.name)}</div></figure>`;
  if (f.kind === "ussd") {
    const w = HELP_WORDS[lang];
    const html = renderToStaticMarkup(React.createElement(UssdScreen, { text: USSD[lang][f.screen], label: w.ussdScreen, reply: w.ussdReply, send: w.ussdSend }));
    return `<figure class="help-figure help-figure-ussd ${cls}" data-fig="${lang}/ussd-${f.screen}">${html}</figure>`;
  }
  return shotHtml(lang, f).replace('class="help-figure help-figure-shot"', `class="help-figure help-figure-shot ${cls}"`);
}
const isWide = (lang, f) => f?.kind === "shot" && ((s) => s && s.width > s.height * 1.3)(SHOTS[lang][f.id] ?? SHOTS.en[f.id]);

function guideHtml(lang, g, file) {
  const ui = UI[lang];
  const w = HELP_WORDS[lang];
  const legacy = (g.legacyIds ?? []).filter((id) => id.startsWith(`${file.key}#`)).map((id) => `<a id="${esc(id.split("#")[1])}"></a>`).join("");
  let h = `<section class="guide-wrap" id="${g.id}">${legacy}<article class="help-guide"><header class="help-guide-head"><div><h3 class="help-guide-title">${esc(g.title)}</h3><p class="help-guide-summary">${inlineHtml(g.summary)}</p></div>${g.hero ? figureHtml(lang, g.hero, "help-guide-hero") : ""}</header>`;
  if (g.intro?.length) h += `<div class="help-guide-intro">${g.intro.map((p) => `<p>${inlineHtml(p)}</p>`).join("")}</div>`;
  if (g.steps?.length)
    h += `<ol class="help-steps">${g.steps
      .map((s, i) => `<li class="help-step ${s.figure ? "has-figure" : ""} ${isWide(lang, s.figure) ? "is-wide" : ""}"><span class="help-step-n">${i + 1}</span><div class="help-step-text"><h4 class="help-step-title">${esc(s.title)}</h4>${s.body.map((p) => `<p>${inlineHtml(p)}</p>`).join("")}</div>${s.figure ? figureHtml(lang, s.figure, "help-step-figure") : ""}</li>`)
      .join("")}</ol>`;
  if (g.points?.length)
    h += `<div class="help-steps">${g.points
      .map((s) => `<section class="help-point ${s.figure ? "has-figure" : ""} ${isWide(lang, s.figure) ? "is-wide" : ""}"><div class="help-point-text"><h4 class="help-point-title">${esc(s.title)}</h4>${s.body.map((p) => `<p>${inlineHtml(p)}</p>`).join("")}</div>${s.figure ? figureHtml(lang, s.figure, "help-point-figure") : ""}</section>`)
      .join("")}</div>`;
  if (g.embed === "ussd-keys") {
    const k = w.ussdKeys;
    h += `<div class="help-embed"><table><caption>${esc(k.title)}</caption><thead><tr><th>${esc(k.key)}</th><th>${esc(k.does)}</th></tr></thead><tbody>${[["98", k.back], ["99", k.main], ["6", k.more], ["0", k.exit]].map(([a, b]) => `<tr><td><strong>${a}</strong></td><td>${esc(b)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  if (g.callouts?.length) h += `<div class="help-callouts">${g.callouts.map((c) => `<aside class="help-callout is-${c.tone}"><span></span><p><span class="help-callout-label">${esc(ui[c.tone === "warning" ? "careful" : c.tone])}: </span>${inlineHtml(c.text)}</p></aside>`).join("")}</div>`;
  if (g.related?.length) {
    const links = g.related.map((id) => {
      const r = CONTENT[lang].guides.find((x) => x.id === id);
      const target = homeFile(id, lang);
      const href = target === fileOf(file.key, lang) ? `#${id}` : `${target}.pdf`;
      return `<a href="${href}">${esc(r.title)}</a>`;
    });
    h += `<p class="related">${esc(ui.related)}: ${links.join(" · ")}</p>`;
  }
  return h + `</article></section>`;
}

function pageHtml(lang, file, guides) {
  const [title, lead] = TITLES[lang][file.role];
  const cats = CONTENT[lang].categories.map((c) => ({ ...c, guides: guides.filter((g) => g.category === c.id) })).filter((c) => c.guides.length);
  const toc = cats.map((c) => `<h3>${esc(c.title)}</h3><ol>${c.guides.map((g) => `<li><a href="#${g.id}">${esc(g.title)}</a></li>`).join("")}</ol>`).join("");
  const body = cats.map((c) => `<section class="cat"><h2>${esc(c.title)}</h2><p>${esc(c.summary)}</p>${c.guides.map((g) => guideHtml(lang, g, file)).join("")}</section>`).join("");
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} · OFSP Marketplace</title><style>${helpCss}${PAGE_CSS}</style></head>
<body><main class="doc help-root"><header class="doc-head"><div><div class="brand">OFSP Marketplace</div><h1>${esc(title)}</h1><p>${esc(lead)}</p><p style="margin-top:.4rem;font-size:.85rem">${esc(UI[lang].updated)}</p></div><div class="help-head-art" style="display:block">${svgOf(file.role === "ussd" ? "hero-ussd" : "hero-help")}</div></header>
<nav class="toc"><h2>${esc(UI[lang].contents)}</h2>${toc}</nav>${body}</main></body></html>`;
}

// ---------------------------------------------------------------- markdown
function figureMd(lang, f, imgs) {
  if (!f) return "";
  if (f.kind === "illustration") return `<img src="images/illustrations/${f.name}.svg" alt="${esc(f.alt)}" width="200">`;
  const key = f.kind === "ussd" ? `${lang}/ussd-${f.screen}` : `${SHOTS[lang][f.id] ? lang : "en"}/${f.id}`;
  imgs.add(key);
  const wide = f.kind === "shot" && isWide(lang, f);
  return `<img src="images/${key}.webp" alt="${esc(f.alt)}" width="${wide ? 640 : 280}">`;
}

function guideMd(lang, g, file, imgs) {
  const ui = UI[lang];
  const legacy = (g.legacyIds ?? []).filter((id) => id.startsWith(`${file.key}#`)).map((id) => `<a id="${id.split("#")[1]}"></a>`);
  const out = [`<a id="${g.id}"></a>${legacy.join("")}`, "", `### ${g.title}`, "", `*${inlineMd(g.summary).replace(/^\*|\*$/g, "")}*`, ""];
  if (g.hero?.kind === "illustration") out.push(figureMd(lang, g.hero, imgs), "");
  for (const p of g.intro ?? []) out.push(inlineMd(p), "");
  (g.steps ?? []).forEach((s, i) => {
    out.push(`**${i + 1}. ${s.title}**`, "");
    for (const p of s.body) out.push(inlineMd(p), "");
    if (s.figure) out.push(figureMd(lang, s.figure, imgs), "");
  });
  for (const s of g.points ?? []) {
    out.push(`**${s.title}**`, "");
    for (const p of s.body) out.push(inlineMd(p), "");
    if (s.figure) out.push(figureMd(lang, s.figure, imgs), "");
  }
  if (g.embed === "ussd-keys") {
    const k = HELP_WORDS[lang].ussdKeys;
    out.push(`| ${k.key} | ${k.does} |`, "|---|---|", ...[["98", k.back], ["99", k.main], ["6", k.more], ["0", k.exit]].map(([a, b]) => `| \`${a}\` | ${b} |`), "");
  }
  for (const c of g.callouts ?? []) out.push(`> **${ui[c.tone === "warning" ? "careful" : c.tone]}:** ${inlineMd(c.text)}`, "");
  if (g.related?.length) {
    const links = g.related.map((id) => {
      const r = CONTENT[lang].guides.find((x) => x.id === id);
      const target = homeFile(id, lang);
      return `[${r.title}](${target === fileOf(file.key, lang) ? "" : `${target}.md`}#${id})`;
    });
    out.push(`${ui.related}: ${links.join(" · ")}`, "");
  }
  return out.join("\n");
}

function fileMd(lang, file, guides, imgs) {
  const [title, lead] = TITLES[lang][file.role];
  const other = lang === "en" ? `[Kiswahili](${fileOf(file.key, "sw")}.md)` : `[English](${fileOf(file.key, "en")}.md)`;
  const cats = CONTENT[lang].categories.map((c) => ({ ...c, guides: guides.filter((g) => g.category === c.id) })).filter((c) => c.guides.length);
  const lines = [
    "<!-- Generated by `npm run help:docs` from src/help/content. Do not edit by hand: change the guide content instead. -->",
    "",
    `# OFSP Marketplace: ${title}`,
    "",
    ...(UI[lang].draft ? [UI[lang].draft, ""] : []),
    `*${lead}*`,
    "",
    `${UI[lang].inApp.replace(/(Kiswahili:|English:)$/, "")} ${other} · PDF: [${fileOf(file.key, lang)}.pdf](${fileOf(file.key, lang)}.pdf)`,
    "",
    `## ${UI[lang].contents}`,
    "",
    ...cats.flatMap((c) => [`**${c.title}**`, "", ...c.guides.map((g) => `- [${g.title}](#${g.id})`), ""]),
    "---",
    "",
  ];
  for (const c of cats) {
    lines.push(`## ${c.title}`, "", `*${c.summary}*`, "");
    for (const g of c.guides) lines.push(guideMd(lang, g, file, imgs), "---", "");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

// ---------------------------------------------------------------- README
function readme() {
  const row = (role, label, key, covers) => `| **${label}** | [${key}.md](${key}.md) · [Kiswahili](${key}.sw.md) | [EN](${key}.pdf) · [SW](${key}.sw.pdf) | ${covers} |`;
  const count = (key, lang) => CONTENT[lang].guides.filter(FILES.find((f) => f.key === key).pick).length;
  return `<!-- Generated by \`npm run help:docs\` (scripts/help/build-docs.mjs). -->

# OFSP Marketplace user guides

Role-based how-to guides for the OFSP Marketplace web app (**ofspmarketplace.com**) and the farmer USSD service (**\\*789\\*3030#**), in English and Kiswahili.

**These files are generated** from the same guide content the app shows in its help (\`src/help/content/{en,sw}\`): the in-app help centre (**More → How-to guides** on phones, **Help** in the menu on computers), the **How do I…?** links on busy screens, and the public help at **/help** for people who are not signed in. Change the guides there, never here, then run \`npm run help:docs\`.

## Guides by role

| Role | Guide | PDF | What it covers |
|---|---|---|---|
${row("farmer", "Farmer", "USER_GUIDE_FARMER", `Home, answering orders, confirming payment, selling, saying yes to produce a centre received, My produce, pickups and receipts, buyer requests and price offers, inputs, advice (${count("USER_GUIDE_FARMER", "en")} guides)`)}
${row("ussd", "Farmer (USSD, any phone)", "USER_GUIDE_FARMER_USSD", `PIN and lockout, the menu, orders, payments, pickups, prices, buyer requests, vines, advice, language, My produce (${count("USER_GUIDE_FARMER_USSD", "en")} guides, with the real USSD screens)`)}
${row("lead", "Lead farmer", "USER_GUIDE_LEAD_FARMER", "Approvals: check, approve or return members' listings; everything else as a farmer")}
${row("buyer", "Buyer", "USER_GUIDE_BUYER", "Finding and ordering, paying the farmer, the pickup code, delivery, problems and ratings, price offers, one Requests flow (with or without documents), Payments, Spending")}
${row("centre", "Collection centre manager", "USER_GUIDE_AGGREGATION_MANAGER", "Today, weighing, walk-ins, the grading checklist, receipts and short batch codes, release, hand-over with the pickup code, farm pickups, setting stock aside, stock and losses, local sales and ward transfers, reports")}
${row("transporter", "Transporter", "USER_GUIDE_TRANSPORT_PROVIDER", "Pickup trips (price, change, cancel), confirming farm pickups, delivery jobs, updates and proof of delivery, closing jobs and earnings")}
${row("input", "Input provider", "USER_GUIDE_INPUT_PROVIDER", "Products with photos, order steps with notes to the farmer, collected and paid, customers, sales")}
${row("officer", "Extension officer", "USER_GUIDE_EXTENSION_OFFICER", "My area this week, CSV reports for your area, farmer filters, quality, location summary, centres, sending advice")}
${row("staff", "Staff and administrator", "USER_GUIDE_STAFF", "Accounts, CSV upload, listing approvals, messages, farmer groups, centres, places and produce, logs, analytics, reports, disputes; admin only: areas, lead-farmer villages, targets, staff accounts")}

Every guide shared by several roles (signing in, language, profile, no network) appears in each role's file. Kiswahili files are **drafts** awaiting native-speaker review (their strings are listed in \`docs/KISWAHILI_REVIEW.md\`).

## How these files are made

| What | Command | Notes |
|---|---|---|
| Screenshots of the real app | \`BASE=http://localhost:5295 API=http://localhost:3195/api/v1 npm run help:shots\` | One command, any running stack (a test stack: it creates orders, payments, trips, requests and offers through the API, find-or-create). Phone 360 × 740 at 2×, desk 1366 × 768, English and Kiswahili UI, WebP. Writes \`src/help/shots/{en,sw}/*.webp\` and \`src/help/shots.{en,sw}.json\`. Re-shoot some: \`-- --only f-order-new,b-pay\`; one language: \`-- --lang sw\`; keep raw pictures and failure screenshots: \`HELP_SHOTS_DEBUG=/tmp/shots\`. Accounts default to the backend seed; override with \`HELP_SHOTS_USERS\`. |
| USSD screens | \`BACKEND_DIR=../backend npm run help:ussd\` | Renders the backend's own USSD screens and texts into \`src/help/ussd-screens.{en,sw}.json\`. |
| These markdown files and PDFs | \`npm run help:docs\` (\`-- --no-pdf\` for markdown only) | Figures are photographed with their numbered marks into \`images/\`. |
| Checks | \`npm run test:help\` and \`BASE=… npm run test:help:e2e\` | Guide integrity, marks, step rules, English/Kiswahili parity, labels, search with real queries; end-to-end: help opens from More / the sidebar and from a How do I…? link, on a phone and a desk. |

Screenshots use fictional demo data (Machakos county, Kangundo). Screens changed by the audit-3 fix round (the farmer's "Sell at KSh …?" confirmation, one Requests flow, the pickup-code hand-over, Today's prices) are written for the final behaviour; re-run the capture after that round merges.
`;
}

// ---------------------------------------------------------------- main
fs.mkdirSync(path.join(IMG, "illustrations"), { recursive: true });
for (const name of Object.keys(types.ILLUSTRATIONS)) {
  fs.writeFileSync(path.join(IMG, "illustrations", `${name}.svg`), svgOf(name).replace("<svg ", '<svg width="240" height="160" '));
}
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "help-docs-html-"));
const pages = [];
const needImgs = new Set();
for (const lang of ["en", "sw"]) {
  for (const file of FILES) {
    const guides = CONTENT[lang].guides.filter(file.pick);
    const name = fileOf(file.key, lang);
    fs.writeFileSync(path.join(OUT, `${name}.md`), fileMd(lang, file, guides, needImgs));
    const html = path.join(tmpDir, `${name}.html`);
    fs.writeFileSync(html, pageHtml(lang, file, guides));
    pages.push({ name, html });
  }
}
fs.writeFileSync(path.join(OUT, "README.md"), readme());
console.log(`markdown: ${pages.length} files, ${needImgs.size} figure images needed`);

if (!NO_PDF) {
  const { loadPlaywright } = await import("./playwright.mjs");
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 860, height: 1200 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const done = new Set();
  for (const { name, html } of pages) {
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle").catch(() => {});
    // Figures for the markdown: photograph each once (marks included).
    for (const fig of await page.locator("figure[data-fig]").all()) {
      const key = await fig.getAttribute("data-fig");
      if (done.has(key) || !needImgs.has(key)) continue;
      done.add(key);
      const png = path.join(tmpDir, `${key.replace("/", "__")}.png`);
      await fig.scrollIntoViewIfNeeded();
      await fig.screenshot({ path: png });
      const out = path.join(IMG, `${key}.webp`);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const r = spawnSync("python3", ["-c", "import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nw=int(sys.argv[3])\nif im.width>w: im=im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)\nim.save(sys.argv[2],'WEBP',quality=72,method=6)", png, out, key.includes("ussd-") ? "520" : "760"]);
      if (r.status !== 0) throw new Error(String(r.stderr));
    }
    await page.pdf({ path: path.join(OUT, `${name}.pdf`), format: "A4", printBackground: true, margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" } });
    console.log(`✓ ${name}.pdf`);
  }
  await browser.close();
  const missing = [...needImgs].filter((k) => !fs.existsSync(path.join(IMG, `${k}.webp`)));
  if (missing.length) console.log(`note: ${missing.length} figure images could not be made: ${missing.slice(0, 10).join(", ")}`);
  // Drop images no file uses any more.
  for (const lang of ["en", "sw"]) {
    const dir = path.join(IMG, lang);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (!needImgs.has(`${lang}/${f.replace(/\.webp$/, "")}`)) fs.rmSync(path.join(dir, f));
  }
}
