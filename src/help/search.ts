/**
 * Help search that runs in the browser (no server, works offline).
 * Copy into the project (e.g. src/help/search.ts) and tune SearchOptions.
 *
 * - Words match as prefixes ("refu" → "refund"); words of 1–2 letters match
 *   whole words only ("no" is not "not").
 * - One typo is allowed in words of 5+ letters ("refnud").
 * - Spelling variants fold together (options.folds), synonyms widen a word
 *   (options.synonyms), filler words are ignored (options.stopWords) unless
 *   they are all that was typed.
 * - Every word typed must match somewhere in a guide; if no guide has them
 *   all, the closest guides come back marked `complete: false`.
 * - Each result points at its best step or answer, with a highlighted snippet.
 */
import type { HelpGuide, HelpValues } from "./types.ts";

export type SearchOptions = {
  /** [pattern, replacement] applied to lower-cased text before splitting. */
  folds?: Array<[RegExp, string]>;
  /** A typed word → other words that mean the same in this product. */
  synonyms?: Record<string, string[]>;
  stopWords?: Iterable<string>;
};

export const DEFAULT_STOP_WORDS = [
  "a",
  "an",
  "the",
  "to",
  "of",
  "and",
  "or",
  "is",
  "are",
  "i",
  "my",
  "me",
  "it",
  "for",
  "on",
  "in",
  "at",
  "do",
  "does",
  "how",
  "what",
  "when",
  "why",
  "can",
  "with",
  "this",
  "that",
  "was",
  "be",
  "you",
  "your",
];

// Field weights: where a match counts most.
const WEIGHT = {
  title: 8,
  keywords: 6,
  summary: 4,
  intro: 2,
  sectionTitle: 4,
  sectionBody: 1.5,
  callout: 1.5,
};

/** Inline markup removed, {{values}} filled: what a reader sees. */
export function plainText(text: string, values: HelpValues = {}): string {
  // Markup first, values after: a value may contain "*" (the USSD code *789*3030#).
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ""));
}

export function normalize(
  text: string,
  folds: SearchOptions["folds"] = [],
): string {
  let t = text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const [re, to] of folds) t = t.replace(re, to);
  return t
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenize(
  text: string,
  folds?: SearchOptions["folds"],
): string[] {
  const n = normalize(text, folds);
  return n ? n.split(" ") : [];
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2;
      j += 2;
    } else if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** How well a typed word matches a word in the text (0 = not at all). */
function wordMatch(query: string, word: string): number {
  if (word === query) return 1;
  if (query.length >= 3 && word.startsWith(query)) return 0.8;
  if (
    query.length >= 5 &&
    withinOneEdit(query, word.slice(0, query.length + 1))
  )
    return 0.5;
  if (query.length >= 5 && withinOneEdit(query, word)) return 0.5;
  return 0;
}

type Section = { kind: "step" | "point"; index: number; title: string } | null;
type Field = {
  section: Section;
  weight: number;
  text: string;
  words: string[];
};
export type HelpIndex = {
  entries: Array<{ guide: HelpGuide; fields: Field[] }>;
  options: Required<Pick<SearchOptions, "folds" | "synonyms">> & {
    stopWords: Set<string>;
  };
};

export function buildHelpIndex(
  guides: HelpGuide[],
  values: HelpValues = {},
  options: SearchOptions = {},
): HelpIndex {
  const folds = options.folds ?? [];
  const entries = guides.map((guide) => {
    const fields: Field[] = [];
    const add = (text: string, weight: number, section: Section = null) => {
      const plain = plainText(text, values);
      if (plain.trim())
        fields.push({
          section,
          weight,
          text: plain,
          words: tokenize(plain, folds),
        });
    };
    add(guide.title, WEIGHT.title);
    add(guide.keywords.join(" "), WEIGHT.keywords);
    add(guide.summary, WEIGHT.summary);
    for (const p of guide.intro ?? []) add(p, WEIGHT.intro);
    guide.steps?.forEach((step, index) => {
      const section = { kind: "step" as const, index, title: step.title };
      add(step.title, WEIGHT.sectionTitle, section);
      for (const p of step.body) add(p, WEIGHT.sectionBody, section);
    });
    guide.points?.forEach((point, index) => {
      const section = { kind: "point" as const, index, title: point.title };
      add(point.title, WEIGHT.sectionTitle, section);
      for (const p of point.body) add(p, WEIGHT.sectionBody, section);
    });
    for (const c of guide.callouts ?? []) add(c.text, WEIGHT.callout);
    return { guide, fields };
  });
  return {
    entries,
    options: {
      folds,
      synonyms: options.synonyms ?? {},
      stopWords: new Set(options.stopWords ?? DEFAULT_STOP_WORDS),
    },
  };
}

export type HelpSnippet = { text: string; marks: Array<[number, number]> };
export type HelpResult = {
  guide: HelpGuide;
  score: number;
  section: Section;
  snippet: HelpSnippet;
  complete: boolean;
};

function snippetOf(
  text: string,
  terms: string[][],
  folds: SearchOptions["folds"],
  width = 140,
): HelpSnippet {
  const marks: Array<[number, number]> = [];
  for (const m of text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)) {
    const norm = tokenize(m[0], folds);
    if (
      norm.some((w) =>
        terms.some((alts) => alts.some((q) => wordMatch(q, w) > 0)),
      )
    ) {
      marks.push([m.index, m.index + m[0].length]);
    }
  }
  if (text.length <= width) return { text, marks };
  const first = marks[0]?.[0] ?? 0;
  let start = Math.max(0, first - Math.floor(width / 3));
  if (start > 0) {
    const space = text.indexOf(" ", start);
    start = space >= 0 && space < first ? space + 1 : start;
  }
  let end = Math.min(text.length, start + width);
  if (end < text.length) {
    const space = text.lastIndexOf(" ", end);
    if (space > start) end = space;
  }
  const prefix = start > 0 ? "…" : "";
  const shift = prefix.length - start;
  return {
    text: prefix + text.slice(start, end) + (end < text.length ? "…" : ""),
    marks: marks
      .filter(([s, e]) => s >= start && e <= end)
      .map(([s, e]) => [s + shift, e + shift]),
  };
}

export function searchHelp(
  index: HelpIndex,
  query: string,
  limit = 8,
): HelpResult[] {
  const { folds, synonyms, stopWords } = index.options;
  const typed = [...new Set(tokenize(query, folds))];
  const meaningful = typed.filter((w) => !stopWords.has(w));
  const words = meaningful.length > 0 ? meaningful : typed;
  if (words.length === 0) return [];
  const terms = words.map((w) => [w, ...(synonyms[w] ?? [])]);

  const results: HelpResult[] = [];
  for (const entry of index.entries) {
    const matched = new Array<boolean>(terms.length).fill(false);
    let score = 0;
    const bySection = new Map<
      string,
      { section: Section; score: number; text: string }
    >();
    for (const field of entry.fields) {
      let fieldScore = 0;
      terms.forEach((alts, t) => {
        let best = 0;
        for (const w of field.words) {
          alts.forEach((q, i) => {
            const s = wordMatch(q, w) * (i === 0 ? 1 : 0.6);
            if (s > best) best = s;
          });
          if (best === 1) break;
        }
        if (best > 0) {
          matched[t] = true;
          fieldScore += best * field.weight;
        }
      });
      if (fieldScore === 0) continue;
      score += fieldScore;
      const key = field.section
        ? `${field.section.kind}:${field.section.index}`
        : "guide";
      const prev = bySection.get(key);
      if (!prev || fieldScore > prev.score) {
        bySection.set(key, {
          section: field.section,
          score: (prev?.score ?? 0) + fieldScore,
          text: field.text,
        });
      } else prev.score += fieldScore;
    }
    const hits = matched.filter(Boolean).length;
    if (hits === 0) continue;
    const ranked = [...bySection.values()].sort((a, b) => b.score - a.score);
    const bestSection = ranked.find((s) => s.section) ?? null;
    const guideOnly = bySection.get("guide");
    const target =
      bestSection && (!guideOnly || bestSection.score >= guideOnly.score * 0.5)
        ? bestSection
        : (guideOnly ?? ranked[0]);
    results.push({
      guide: entry.guide,
      score: score * (hits / terms.length) ** 2,
      section: target.section,
      snippet: snippetOf(
        target.section === null ? plainText(entry.guide.summary) : target.text,
        terms,
        folds,
      ),
      complete: hits === terms.length,
    });
  }
  const complete = results.filter((r) => r.complete);
  return (complete.length > 0 ? complete : results)
    .sort(
      (a, b) => b.score - a.score || a.guide.title.localeCompare(b.guide.title),
    )
    .slice(0, limit);
}
