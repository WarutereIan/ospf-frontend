import type { HelpGuide } from "../../types.ts";

const I = "USER_GUIDE_INPUT_PROVIDER";
const AUD: HelpGuide["audience"] = ["input"];

/** Rasimu ya Kiswahili: muuzaji wa pembejeo. */
export const input: HelpGuide[] = [
  {
    id: "input-products",
    audience: AUD,
    category: "i-shop",
    title: "Ongeza na badilisha bidhaa",
    summary: "Weka miche, mbolea au zana sokoni pamoja na bei, kiasi na picha.",
    keywords: ["bidhaa", "ongeza bidhaa", "bei", "kiasi", "picha", "haiuzwi", "futa bidhaa", "product"],
    hero: { kind: "illustration", name: "input-shop", alt: "" },
    intro: ["Wakulima wanaagiza bidhaa zako kwenye programu au kwa USSD (**6**). Anza kwa kuongeza bidhaa zako."],
    steps: [
      {
        title: "Fungua Bidhaa",
        body: ["Fungua **Bidhaa** na ubonyeze **Ongeza bidhaa** (1), au **Badilisha** kwenye bidhaa (2)."],
        figure: { kind: "shot", id: "i-products", alt: "Bidhaa: Ongeza bidhaa (1) na bidhaa (2)." },
      },
      {
        title: "Jaza maelezo",
        body: ["Jaza **Jina** (1), aina, **Bei kwa kipimo (KSh)** (2), kipimo (kipande, gunia, kilo…), kiasi kilichopo, onyo la kiasi kidogo ukipenda, mahali wakulima wanachukua na maelezo."],
        figure: { kind: "shot", id: "i-product-form", alt: "Ongeza bidhaa: Jina (1), Bei kwa kipimo (KSh) (2) na Hifadhi bidhaa (3)." },
      },
      { title: "Weka picha", body: ["Weka hadi picha 6 za bidhaa. Wakulima wanaona ya kwanza."] },
      { title: "Iweke sokoni na uhifadhi", body: ["Chagua **Inauzwa** au **Haiuzwi**, na ubonyeze **Hifadhi bidhaa** (3)."] },
    ],
    callouts: [{ tone: "note", text: "Bidhaa ikiisha inaondolewa sokoni yenyewe. Bidhaa yenye maagizo yanayoendelea haiwezi kufutwa: iweke **Haiuzwi** badala yake." }],
    action: { label: "Fungua Bidhaa", to: "/dashboard/inputs" },
    related: ["input-orders", "input-customers"],
    legacyIds: [`${I}#3-add-and-edit-products`, `${I}#1-sign-in-and-first-steps`, `${I}#2-where-things-are`],
  },
  {
    id: "input-orders",
    audience: AUD,
    category: "i-shop",
    title: "Shughulikia agizo hatua kwa hatua",
    summary: "Kubali agizo la mkulima, mwambie likiwa tayari, na ulimalize akichukua na kulipa.",
    keywords: ["agizo", "kubali agizo", "tayari kuchukuliwa", "amechukua na kulipa", "ujumbe kwa mkulima", "weka limelipwa", "order"],
    steps: [
      {
        title: "Tafuta agizo",
        body: ["Maagizo mapya yako juu kwenye **Maagizo** (2) pamoja na mkulima, bidhaa, kiasi, jumla na kama limelipwa. Tumia **Tafuta** (1) kwa namba ya agizo, jina la mkulima au simu."],
        figure: { kind: "shot", id: "i-orders", alt: "Maagizo: Tafuta (1) na agizo (2)." },
      },
      { title: "Kubali au kataa", body: ["Bonyeza **Kubali agizo**, au **Kataa** na uthibitishe. Bonyeza agizo kulifungua."] },
      { title: "Mwambie mkulima likiwa tayari", body: ["Kwenye agizo unaweza kuandika **Ujumbe kwa mkulima** (si lazima), kwa mfano *tayari Ijumaa baada ya saa nane*; unatumwa pamoja na hatua inayofuata. Bidhaa zikiwa tayari, bonyeza **Tayari kuchukuliwa** (au hatua ya kupeleka kama unapeleka)."] },
      { title: "Maliza akichukua na kulipa", body: ["Mkulima akishapata bidhaa, maliza agizo: chagua kwamba amechukua na kulipa (andika namba ya M-Pesa ukipenda), au kwamba amechukua lakini bado hajalipa. Liweke limelipwa baadaye kwa **Weka limelipwa**."] },
    ],
    callouts: [{ tone: "warning", text: "Thibitisha *amelipa* tu ukipokea pesa. Mkulima anakulipa moja kwa moja; OFSP Marketplace haichukui ada." }],
    action: { label: "Fungua Maagizo", to: "/dashboard/input-orders" },
    related: ["input-products", "input-customers"],
    legacyIds: [`${I}#4-handle-an-order-step-by-step`, `${I}#5-get-paid-and-finish-the-order`],
  },
  {
    id: "input-customers",
    audience: AUD,
    category: "i-shop",
    title: "Wateja, mauzo na malipo",
    summary: "Ona wanaonunua kwako, kinachosubiri kulipwa na bidhaa zinazouzwa zaidi.",
    keywords: ["wateja", "mauzo", "malipo", "zinazouzwa zaidi", "bado kulipwa", "customers", "sales"],
    points: [
      {
        title: "Wateja wangu ni akina nani?",
        body: ["**Wateja** inaorodhesha wakulima walioagiza kwako (2), pamoja na eneo lao, idadi ya maagizo, agizo la mwisho, walichotumia kwako na **Piga simu**. Tumia **Tafuta mteja** (1). Bonyeza mteja kuona maagizo yake."],
        figure: { kind: "shot", id: "i-customers", alt: "Wateja: Tafuta mteja (1) na mteja (2)." },
      },
      {
        title: "Nimeuza kiasi gani?",
        body: ["**Zaidi** → **Mauzo** inaonyesha maagizo uliyoweka kuwa yamelipwa: mwezi huu (1), wakati wote, yanayosubiri kulipwa (2) (maagizo yaliyokubaliwa ambayo bado hayajawekwa kuwa yamelipwa), zinazouzwa zaidi na maagizo yaliyolipwa."],
        figure: { kind: "shot", id: "i-sales", alt: "Mauzo: Mwezi huu (1) na yanayosubiri kulipwa (2)." },
      },
      { title: "Malipo ni nini?", body: ["**Zaidi** → **Malipo** inaonyesha kumbukumbu za malipo za akaunti yako. Mauzo yako ya pembejeo yanahesabiwa kwenye **Mauzo**."] },
    ],
    action: { label: "Fungua Wateja", to: "/dashboard/customers" },
    related: ["input-orders"],
    legacyIds: [`${I}#6-customers`, `${I}#7-sales-and-payments`],
  },
  {
    id: "input-trouble",
    audience: AUD,
    category: "problems",
    title: "Muuzaji wa pembejeo: tatizo likitokea",
    summary: "Bidhaa isiyoweza kufutwa, agizo lisilobadilika, mkulima ambaye hajalipa.",
    keywords: ["tatizo", "haiwezi kufutwa", "hajalipa", "mgogoro", "problem"],
    points: [
      { title: "Imeshindikana kufuta bidhaa; huenda ina maagizo", body: ["Iweke **Haiuzwi** badala yake."] },
      { title: "Imeshindikana kubadilisha agizo hili", body: ["Fungua upya na uangalie hatua ya sasa ya agizo."] },
      { title: "Mkulima hakulipa alipochukua", body: ["Rekodi kwamba amechukua lakini bado hajalipa. Agizo linabaki kwenye yanayosubiri kulipwa mpaka ubonyeze **Weka limelipwa**."] },
      { title: "Mgogoro", body: ["Mpigie mkulima. Mkishindwa kukubaliana, piga simu huduma ya OFSP."] },
    ],
    related: ["input-orders", "no-network"],
    legacyIds: [`${I}#9-if-something-goes-wrong`],
  },
];
