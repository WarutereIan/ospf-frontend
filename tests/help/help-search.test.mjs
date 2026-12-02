/**
 * Help search with real queries (the users' own words, slang, typos, both
 * languages), who may read what, and labels copied from the app.
 * Run: npm run test:help
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("../../", import.meta.url);
const { buildHelpIndex, searchHelp } = await import("../../src/help/search.ts");
const { HELP_SEARCH_OPTIONS } = await import("../../src/help/search-options.ts");
const { audiencesFor, canRead, inGroup } = await import("../../src/help/audience.ts");
const CONTENT = {
  en: (await import("../../src/help/content/en/index.ts")).default,
  sw: (await import("../../src/help/content/sw/index.ts")).default,
};
const VALUES = { ussd: "*789*3030#" };

function top(lang, query, role = "staff", n = 3) {
  const guides = CONTENT[lang].guides.filter((g) => canRead(role, g));
  const idx = buildHelpIndex(guides, VALUES, HELP_SEARCH_OPTIONS);
  return searchHelp(idx, query, n);
}
const ids = (rs) => rs.map((r) => r.guide.id);

describe("help search: real queries find the right guide in the top 3", () => {
  const cases = [
    // [language, query, expected guide id, role]
    ["en", "confirm payment", "confirm-payment", "farmer"],
    ["en", "buyer says paid", "confirm-payment", "farmer"],
    ["en", "money not received", "confirm-payment", "farmer"],
    ["en", "m-pesa", "confirm-payment", "farmer"],
    ["en", "M Pesa", "confirm-payment", "farmer"],
    ["en", "accept order", "answer-order", "farmer"],
    ["en", "how do i sell my potatoes", "sell-produce", "farmer"],
    ["en", "ready to sell", "ready-to-sell", "farmer"],
    ["en", "pick up truck", "book-pickup", "farmer"],
    ["en", "lorry", "book-pickup", "farmer"],
    ["en", "receipt", "pickup-collected", "farmer"],
    ["en", "tender", "buyer-requests-farmer", "farmer"],
    ["en", "price offer", "price-offers-farmer", "farmer"],
    ["en", "vines", "buy-inputs", "farmer"],
    ["en", "fertilizer", "buy-inputs", "farmer"],
    ["en", "ussd", "ussd-start", "farmer"],
    ["en", "*789*3030#", "ussd-start", "farmer"],
    ["en", "pin locked", "ussd-trouble", "farmer"],
    ["en", "pasword", "forgot-password", null],
    ["en", "cant log in", "login-trouble", null],
    ["en", "register", "how-to-join", null],
    ["en", "no internet", "no-network", "farmer"],
    ["en", "kiswahili", "language", "farmer"],
    ["en", "malipo", "confirm-payment", "farmer"],
    ["en", "approve listing", "lead-approve", "lead_farmer"],
    ["en", "pay farmer", "buyer-pay", "buyer"],
    ["en", "pickup code", "buyer-collect", "buyer"],
    ["en", "documents", "buyer-request", "buyer"],
    ["en", "pickup code", "centre-handover", "aggregation_manager"],
    ["en", "weigh", "centre-weigh", "aggregation_manager"],
    ["en", "record loss", "centre-stock", "aggregation_manager"],
    ["en", "release", "centre-release", "aggregation_manager"],
    ["en", "create trip", "transport-trip", "transport_provider"],
    ["en", "boda", "transport-job", "transport_provider"],
    ["en", "accept job", "transport-job", "transport_provider"],
    ["en", "add product", "input-products", "input_provider"],
    ["en", "send advice", "officer-advice", "officer"],
    ["en", "csv", "officer-area", "officer"],
    ["en", "add user", "staff-users", "staff"],
    ["en", "farmer group", "staff-groups", "staff"],
    ["en", "targets", "admin-targets", "admin"],
    ["sw", "thibitisha malipo", "confirm-payment", "farmer"],
    ["sw", "sijapokea", "confirm-payment", "farmer"],
    ["sw", "kubali agizo", "answer-order", "farmer"],
    ["sw", "uza mazao", "sell-produce", "farmer"],
    ["sw", "uchukuzi", "book-pickup", "farmer"],
    ["sw", "nimesahau nenosiri", "forgot-password", null],
    ["sw", "lugha", "language", "farmer"],
    ["sw", "miche", "buy-inputs", "farmer"],
    ["sw", "idhinisha", "lead-approve", "lead_farmer"],
    ["sw", "lipa mkulima", "buyer-pay", "buyer"],
    ["sw", "namba ya kuchukua", "buyer-collect", "buyer"],
    ["sw", "pima mzigo", "centre-weigh", "aggregation_manager"],
    ["sw", "ushauri", "officer-advice", "officer"],
    ["sw", "hakuna mtandao", "no-network", "farmer"],
    ["sw", "mpesa", "confirm-payment", "farmer"],
  ];
  for (const [lang, q, want, role] of cases) {
    test(`${lang} “${q}” (${role ?? "signed out"}) → ${want}`, () => {
      const got = ids(top(lang, q, role));
      assert.ok(got.includes(want), `got ${got.join(", ")}`);
    });
  }

  test("a typo still finds the guide (one edit in words of 5+ letters)", () => {
    assert.ok(ids(top("en", "confrim payment", "farmer")).includes("confirm-payment"));
    assert.ok(ids(top("en", "recipt", "farmer")).some((id) => /pickup-collected|centre-receipts/.test(id)));
  });

  test("filler words are ignored", () => {
    assert.deepEqual(ids(top("en", "how do I confirm the payment", "farmer")), ids(top("en", "confirm payment", "farmer")));
    assert.deepEqual(ids(top("sw", "nawezaje kuthibitisha malipo yangu", "farmer")).slice(0, 1), ids(top("sw", "kuthibitisha malipo", "farmer")).slice(0, 1));
  });

  test("short words match whole words only (“no” is not “not”)", () => {
    const rs = top("en", "no", "farmer", 50);
    for (const r of rs) assert.ok(/\bno\b/i.test(JSON.stringify(r.guide)), r.guide.id);
  });

  test("results jump to the matching step", () => {
    const [r] = top("en", "report I have not received it", "farmer");
    assert.equal(r.guide.id, "confirm-payment");
    assert.equal(r.section?.kind, "step");
    assert.equal(r.section?.index, 3);
  });

  test("nothing found returns no results, words found in no single guide come back as closest matches", () => {
    assert.equal(top("en", "zzqxw", "farmer").length, 0);
    const partial = top("en", "pickup transformer", "farmer");
    assert.ok(partial.length > 0 && partial.every((r) => !r.complete));
  });
});

describe("who may read what", () => {
  const guides = CONTENT.en.guides;
  const readable = (role) => guides.filter((g) => canRead(role, g)).map((g) => g.id);

  test("signed-out people see only public guides (joining, sign-in, USSD)", () => {
    const pub = readable(null);
    for (const id of ["how-to-join", "sign-in", "forgot-password", "login-trouble", "ussd-start"]) assert.ok(pub.includes(id), id);
    for (const id of ["confirm-payment", "buyer-pay", "staff-users", "profile"]) assert.ok(!pub.includes(id), id);
  });

  test("a farmer does not see other roles' guides; a lead farmer sees approvals too", () => {
    const f = readable("farmer");
    assert.ok(f.includes("confirm-payment") && f.includes("ussd-orders") && f.includes("profile"));
    for (const id of ["buyer-pay", "centre-release", "staff-users", "admin-targets", "lead-check"]) assert.ok(!f.includes(id), id);
    const l = readable("lead_farmer");
    assert.ok(l.includes("lead-check") && l.includes("confirm-payment"));
  });

  test("each field role sees its own work and the shared guides", () => {
    assert.ok(readable("buyer").includes("buyer-collect") && !readable("buyer").includes("confirm-payment"));
    assert.ok(readable("aggregation_manager").includes("centre-handover") && !readable("aggregation_manager").includes("buyer-pay"));
    assert.ok(readable("transport_provider").includes("transport-road"));
    assert.ok(readable("input_provider").includes("input-orders"));
    for (const role of ["buyer", "aggregation_manager", "transport_provider", "input_provider", "officer"]) assert.ok(readable(role).includes("using-help"), role);
  });

  test("staff and admins may read every guide; their help opens on office guides", () => {
    assert.equal(readable("staff").length, guides.length);
    assert.equal(readable("admin").length, guides.length);
    const office = guides.filter((g) => inGroup(g, "mine", "staff")).map((g) => g.id);
    assert.ok(office.includes("staff-users") && !office.includes("confirm-payment"));
    assert.ok(audiencesFor("admin").has("admin"));
  });
});

describe("labels are the app's own words", () => {
  // Labels from the audit-3 fix round (being built now): the lead re-checks these after it merges.
  const PENDING = new Set(["Yes, sell", "Has documents", "Send your price", "Change my price", "Withdraw my price", "Hand over to buyer", "The buyer has no code", "ID number", "Ndiyo, uza"]);
  const OTHER = new Set(["ofspmarketplace.com"]);
  const ussd = Object.fromEntries(["en", "sw"].map((l) => [l, JSON.parse(fs.readFileSync(new URL(`src/help/ussd-screens.${l}.json`, root), "utf8")).screens]));
  async function words(lang) {
    const dir = new URL(`src/i18n/locales/${lang}/`, root);
    const out = [];
    const flat = (o) => {
      for (const v of Object.values(o ?? {})) typeof v === "string" ? out.push(v) : v && typeof v === "object" && flat(v);
    };
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".ts") && f !== "index.ts") flat((await import(new URL(f, dir))).default);
    return out;
  }
  const norm = (s) =>
    s
      .replace(/\{\{ussd\}\}|\*789\*3030#/g, "…")
      .replace(/\{\w+\}/g, "…")
      .replace(/KSh …|… kg/g, "…")
      .replace(/ \((Optional|si lazima)\)$/i, "")
      .replace(/\s+/g, " ")
      .toLowerCase();

  for (const lang of ["en", "sw"]) {
    test(`every **label** in the ${lang} guides is on a screen (locale files or USSD texts)`, async () => {
      const corpus = [...(await words(lang)), ...(await words("en")), ...Object.values(ussd[lang]), ...Object.values(ussd.en)].map(norm).join("\n");
      const missing = new Set();
      for (const g of CONTENT[lang].guides) {
        const texts = [g.title, g.summary, ...(g.intro ?? []), ...[...(g.steps ?? []), ...(g.points ?? [])].flatMap((b) => [b.title, ...b.body]), ...(g.callouts ?? []).map((c) => c.text)];
        for (const t of texts) for (const m of t.matchAll(/\*\*(.+?)\*\*/g)) if (!PENDING.has(m[1]) && !OTHER.has(m[1]) && !corpus.includes(norm(m[1]))) missing.add(`${g.id}: ${m[1]}`);
      }
      assert.deepEqual([...missing], []);
    });
  }
});
