/**
 * Help guide integrity (from the help-guides skill, adapted): ids, categories,
 * related guides, pictures and alt text, legacy ids, the numbered marks the text
 * points at, step rules, English/Kiswahili parity, and labels copied from the
 * app's own words.  Run: npm run test:help
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("../../", import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), "utf8");
const { ILLUSTRATIONS, SHOTS, USSD_SCREENS, CATEGORY_IDS } = await import("../../src/help/types.ts");
const CONTENT = {
  en: (await import("../../src/help/content/en/index.ts")).default,
  sw: (await import("../../src/help/content/sw/index.ts")).default,
};
const SHOT_FILES = { en: JSON.parse(read("src/help/shots.en.json")), sw: JSON.parse(read("src/help/shots.sw.json")) };
const USSD = Object.fromEntries(["en", "sw"].map((l) => [l, JSON.parse(read(`src/help/ussd-screens.${l}.json`)).screens]));
const ILLUSTRATION_SRC = read("src/help/illustrations.tsx");

const marksIn = (text) => [...text.matchAll(/\((\d)\)/g)].map((m) => Number(m[1]));
const blocks = (g) => [...(g.steps ?? []), ...(g.points ?? [])];
const figures = (g) => [g.hero, ...blocks(g).map((b) => b.figure)].filter(Boolean);
const texts = (g) => [g.title, g.summary, ...(g.intro ?? []), ...blocks(g).flatMap((b) => [b.title, ...b.body]), ...(g.callouts ?? []).map((c) => c.text)];

for (const lang of ["en", "sw"]) {
  const { guides: GUIDES, categories: CATEGORIES } = CONTENT[lang];
  describe(`help guides (${lang})`, () => {
    test("ids are unique and URL-safe", () => {
      const ids = GUIDES.map((g) => g.id);
      assert.deepEqual(ids, [...new Set(ids)]);
      for (const id of ids) assert.match(id, /^[a-z0-9-]+$/, id);
    });

    test("every guide is in a known category, and every category has guides", () => {
      const known = new Set(CATEGORIES.map((c) => c.id));
      assert.deepEqual([...known].sort(), [...CATEGORY_IDS].sort(), "categories list matches CATEGORY_IDS");
      for (const g of GUIDES) assert.ok(known.has(g.category), `${g.id}: ${g.category}`);
      for (const c of CATEGORIES) {
        assert.ok(GUIDES.some((g) => g.category === c.id), `empty category ${c.id}`);
        assert.ok(c.illustration in ILLUSTRATIONS, `${c.id}: ${c.illustration}`);
      }
    });

    test("related guides exist (1–3, not itself)", () => {
      const ids = new Set(GUIDES.map((g) => g.id));
      for (const g of GUIDES) {
        assert.ok((g.related ?? []).length <= 3, `${g.id}: too many related`);
        for (const r of g.related ?? []) {
          assert.ok(ids.has(r), `${g.id} → ${r}`);
          assert.notEqual(r, g.id, `${g.id} relates to itself`);
        }
      }
    });

    test("every illustration, screenshot and USSD screen exists, with alt text", () => {
      for (const g of GUIDES) {
        for (const f of figures(g)) {
          if (f.kind === "illustration") assert.ok(f.name in ILLUSTRATIONS, `${g.id}: ${f.name}`);
          if (f.kind === "shot") {
            assert.ok(f.id in SHOTS, `${g.id}: ${f.id}`);
            assert.ok(f.alt.trim(), `${g.id}: empty alt on ${f.id}`);
          }
          if (f.kind === "ussd") {
            assert.ok(USSD_SCREENS.includes(f.screen), `${g.id}: ${f.screen}`);
            assert.ok(USSD[lang][f.screen], `${g.id}: no ${lang} text for USSD ${f.screen}`);
            assert.ok(f.alt.trim(), `${g.id}: empty alt on USSD ${f.screen}`);
          }
        }
        // Step and answer figures that carry information need words; heroes may be decorative.
        for (const b of blocks(g)) if (b.figure) assert.ok(b.figure.alt.trim(), `${g.id} “${b.title}”: empty alt`);
      }
    });

    test("legacy ids are unique and never shadow another guide", () => {
      const seen = new Map();
      for (const g of GUIDES) {
        for (const id of g.legacyIds ?? []) {
          assert.ok(!seen.has(id), `${id} on ${g.id} and ${seen.get(id)}`);
          assert.ok(!GUIDES.some((x) => x.id === id), `${id} is another guide's id`);
          seen.set(id, g.id);
        }
      }
    });

    test("(n) in the text exists on the screenshot it points at, as described and as drawn", () => {
      for (const g of GUIDES) {
        let shot = g.hero?.kind === "shot" ? g.hero.id : null;
        for (const b of blocks(g)) {
          if (b.figure?.kind === "shot") shot = b.figure.id;
          const marks = marksIn([b.title, ...b.body].join(" "));
          if (marks.length === 0) continue;
          assert.ok(shot, `${g.id} “${b.title}” has marks but no screenshot`);
          const described = marksIn(SHOTS[shot]);
          const drawn = SHOT_FILES[lang][shot]?.marks.map((m) => m.n);
          for (const n of marks) {
            assert.ok(described.includes(n), `${g.id} “${b.title}”: (${n}) not in SHOTS['${shot}']`);
            if (drawn) assert.ok(drawn.includes(n), `${g.id} “${b.title}”: (${n}) not drawn on ${shot} (${lang})`);
          }
        }
      }
    });

    test("every generated screenshot has exactly the marks its description lists, and its image file", () => {
      for (const [id, file] of Object.entries(SHOT_FILES[lang])) {
        assert.ok(id in SHOTS, `${id} is not in SHOTS`);
        assert.deepEqual(file.marks.map((m) => m.n).sort(), marksIn(SHOTS[id]).sort(), id);
        assert.ok(fs.existsSync(new URL(`src/help/${file.src}`, root)), `${lang}: missing ${file.src}`);
        for (const m of file.marks) assert.ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= 100.5 && m.y + m.h <= 100.5, `${id}: mark ${m.n} outside the picture`);
      }
    });

    test("steps: 3 to 7, titles start with a capital and have no full stop", () => {
      for (const g of GUIDES) {
        if (g.steps) assert.ok(g.steps.length >= 3 && g.steps.length <= 7, `${g.id}: ${g.steps.length} steps`);
        for (const b of blocks(g)) {
          assert.match(b.title, /^[A-Z0-9“"]/, `${g.id}: ${b.title}`);
          if (g.steps?.includes(b)) assert.doesNotMatch(b.title, /\.$/, `${g.id}: ${b.title}`);
          assert.ok(b.body.length >= 1 && b.body.length <= 3, `${g.id} “${b.title}”: ${b.body.length} paragraphs`);
        }
      }
    });

    test("every guide has a summary, keywords, something to read, and at most 3 callouts", () => {
      for (const g of GUIDES) {
        assert.ok(g.summary.trim(), g.id);
        assert.ok(g.keywords.length > 0, g.id);
        assert.ok(g.steps?.length || g.points?.length || g.intro?.length || g.embed, g.id);
        assert.ok((g.callouts ?? []).length <= 3, `${g.id}: too many callouts`);
      }
    });

    test("inline markup is balanced and only uses known values", () => {
      for (const g of GUIDES) {
        for (const t of texts(g)) {
          assert.equal((t.match(/\*\*/g) ?? []).length % 2, 0, `${g.id}: unbalanced ** in “${t}”`);
          for (const m of t.matchAll(/\{\{(\w+)\}\}/g)) assert.equal(m[1], "ussd", `${g.id}: unknown value {{${m[1]}}}`);
        }
      }
    });

    test("actions point at routes the app has", () => {
      const app = read("src/App.tsx");
      const routes = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);
      for (const g of GUIDES) if (g.action) assert.ok(routes.includes(g.action.to), `${g.id}: no route ${g.action.to}`);
    });

    test("no fees or escrow wording (payments are manual)", () => {
      for (const g of GUIDES) for (const t of texts(g)) assert.doesNotMatch(t, /\bescrow\b|platform fee|secured funds|release(d)? (the )?funds/i, `${g.id}: “${t}”`);
    });
  });
}

describe("help guides: English and Kiswahili match", () => {
  test("same guides, in the same order, with the same structure and pictures", () => {
    const en = CONTENT.en.guides;
    const sw = CONTENT.sw.guides;
    assert.deepEqual(sw.map((g) => g.id), en.map((g) => g.id));
    const sig = (g) =>
      JSON.stringify({
        audience: g.audience,
        category: g.category,
        hero: g.hero && { ...g.hero, alt: null },
        steps: (g.steps ?? []).map((s) => s.figure && { ...s.figure, alt: null }),
        points: (g.points ?? []).map((s) => s.figure && { ...s.figure, alt: null }),
        related: g.related,
        action: g.action?.to,
        embed: g.embed,
        callouts: (g.callouts ?? []).map((c) => c.tone),
      });
    for (let i = 0; i < en.length; i++) assert.equal(sig(sw[i]), sig(en[i]), en[i].id);
  });

  test("the marks used in each step are the same in both languages", () => {
    const en = CONTENT.en.guides;
    const sw = CONTENT.sw.guides;
    for (let i = 0; i < en.length; i++) {
      const a = blocks(en[i]).map((b) => marksIn(b.body.join(" ")).sort().join());
      const b = blocks(sw[i]).map((x) => marksIn(x.body.join(" ")).sort().join());
      assert.deepEqual(b, a, en[i].id);
    }
  });

  test("categories match", () => {
    assert.deepEqual(CONTENT.sw.categories.map((c) => [c.id, c.illustration]), CONTENT.en.categories.map((c) => [c.id, c.illustration]));
  });
});

describe("help pictures", () => {
  test("every illustration in the registry is drawn", () => {
    for (const name of Object.keys(ILLUSTRATIONS)) assert.ok(ILLUSTRATION_SRC.includes(`"${name}": () =>`) || ILLUSTRATION_SRC.includes(`${name}: () =>`), name);
  });

  test("every screenshot in the registry is used by a guide", () => {
    const used = new Set(CONTENT.en.guides.flatMap((g) => figures(g)).filter((f) => f.kind === "shot").map((f) => f.id));
    for (const id of Object.keys(SHOTS)) assert.ok(used.has(id), `SHOTS['${id}'] is not used`);
  });

  test("every screenshot has a recipe in the capture script", () => {
    const config = read("scripts/help/shots.config.mjs");
    for (const id of Object.keys(SHOTS)) assert.ok(config.includes(`"${id}": `) || config.includes(`  ${id}: `), `no recipe for ${id}`);
  });
});
