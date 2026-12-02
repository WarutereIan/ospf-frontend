import type { HelpGuide } from "../../types.ts";

const O = "USER_GUIDE_EXTENSION_OFFICER";
const AUD: HelpGuide["audience"] = ["officer"];

/** Rasimu ya Kiswahili: afisa ugani (kompyuta). */
export const officer: HelpGuide[] = [
  {
    id: "officer-area",
    audience: AUD,
    category: "o-area",
    title: "Eneo langu wiki hii",
    summary: "Kilichotokea eneo lako wiki hii, mwenendo wa wiki 12 na upakuaji wa haraka.",
    keywords: ["eneo langu", "dashibodi", "wiki hii", "mwenendo", "wakulima kwa wadi", "my area"],
    hero: { kind: "illustration", name: "officer-advice", alt: "" },
    intro: ["Unaona eneo tu ulilopewa na msimamizi (kaunti, kaunti ndogo au wadi). Mpaka liwekwe, huoni wakulima."],
    points: [
      {
        title: "Eneo langu lina nini?",
        body: ["**Eneo lako: …** na siku 7 zilizopita (1): mazao yaliyowekwa sokoni, maagizo, mizigo iliyofika vituoni na ushauri uliotumwa. Kisha wakulima (waliosajiliwa, wanaotumia, waliojiunga mwezi huu), vituo vya kukusanya, mazao yaliyoletwa wiki 12 zilizopita (pamoja na jedwali), wakulima kwa wadi, **Ripoti za eneo lako** (2) na kilichotokea wiki hii."],
        figure: { kind: "shot", id: "o-area", alt: "Eneo langu wiki hii: siku 7 zilizopita (1) na Ripoti za eneo lako (2)." },
      },
      { title: "Napakuaje ripoti?", body: ["Chini ya **Ripoti za eneo lako**, bonyeza wakulima, mizigo iliyofika vituoni au maagizo. Faili ya CSV inapakuliwa (inafunguka kwenye Excel). Wakulima na kumbukumbu za eneo lako tu ndizo zinajumuishwa."] },
    ],
    action: { label: "Fungua Eneo langu", to: "/dashboard/county-officer" },
    related: ["officer-farmers", "officer-advice"],
    legacyIds: [`${O}#3-my-area-this-week`, `${O}#4-download-reports-for-your-area`, `${O}#1-sign-in-and-first-steps`, `${O}#2-where-things-are`],
  },
  {
    id: "officer-farmers",
    audience: AUD,
    category: "o-area",
    title: "Tafuta na chuja wakulima",
    summary: "Tafuta wakulima wa eneo lako, chuja kwa mahali au kikundi, pakua orodha.",
    keywords: ["wakulima", "tafuta mkulima", "chuja", "wadi", "kikundi", "csv", "pakua", "farmers"],
    steps: [
      {
        title: "Fungua Wakulima",
        body: ["Fungua **Wakulima**. Orodha inaanza na eneo lako, pamoja na jina, simu, mahali na tarehe ya kujiunga."],
        figure: { kind: "shot", id: "o-farmers", alt: "Wakulima: Tafuta mkulima (1), Chuja (2) na Pakua wakulima (CSV) (3)." },
      },
      { title: "Tafuta au chuja", body: ["Andika kwenye **Tafuta mkulima** (1) (jina au simu), au bonyeza **Chuja** (2) uchague kaunti ndogo, wadi na kikundi cha wakulima. **Ondoa vichujio** inarudisha kama mwanzo."] },
      { title: "Pakua orodha", body: ["Bonyeza **Pakua wakulima (CSV)** (3). Ina vichujio vile vile vya skrini."] },
      { title: "Fungua mkulima", body: ["Bonyeza jina la mkulima kuona simu, tarehe ya kujiunga, alipotumia mwisho, ukubwa wa shamba, kikundi, mazao sokoni na maagizo ya karibuni. Bonyeza **Tuma ushauri kwa mkulima huyu** kumwandikia yeye tu."] },
    ],
    action: { label: "Fungua Wakulima", to: "/dashboard/county-officer/farmers" },
    related: ["officer-area", "officer-advice"],
    legacyIds: [`${O}#5-find-and-filter-farmers`],
  },
  {
    id: "officer-quality",
    audience: AUD,
    category: "o-area",
    title: "Ubora, muhtasari wa maeneo na vituo",
    summary: "Madaraja yaliyotolewa na vituo, mauzo na mzigo kwa mahali, na vituo vya eneo lako.",
    keywords: ["viwango vya ubora", "madaraja", "muhtasari wa maeneo", "mauzo kwa mahali", "vituo", "ramani", "ubora", "quality"],
    points: [
      {
        title: "Viwango vya ubora ni nini?",
        body: ["Madaraja na vipimo vilivyorekodiwa na vituo vya eneo lako. Chagua kipindi, kaunti ndogo, aina ya kituo na kituo (1). Unaona mizigo iliyopimwa, vipimo vilivyofikia kiwango, iliyokataliwa, madaraja yaliyotolewa, jedwali la vipimo, madaraja wiki kwa wiki na kwa kituo. Bonyeza **Pakua CSV** (2)."],
        figure: { kind: "shot", id: "o-quality", alt: "Viwango vya ubora: vichujio (1) na Pakua CSV (2)." },
      },
      { title: "Muhtasari wa maeneo ni nini?", body: ["Kwa mipango na ripoti: mauzo kwa mahali au mzigo kwa mahali, kwa kipindi, kwa kaunti, kaunti ndogo au wadi. Agizo linahesabiwa kuwa limeuzwa likishafikishwa au kuchukuliwa. **Pakua CSV**."] },
      {
        title: "Vituo vya kukusanya ni nini?",
        body: ["Vituo vya eneo lako: jumla (1), na kwa kila kituo (2) meneja wake (**Piga simu**), mzigo, nafasi, kilichoingia na kutoka leo na hali, pamoja na ramani."],
        figure: { kind: "shot", id: "o-centres", alt: "Vituo vya kukusanya: jumla (1) na kituo (2)." },
      },
    ],
    related: ["officer-area"],
    legacyIds: [`${O}#6-quality-standards`, `${O}#7-location-summary`, `${O}#8-collection-centres`],
  },
  {
    id: "officer-advice",
    audience: AUD,
    category: "o-area",
    title: "Tuma ushauri kwa wakulima",
    summary: "Tuma ushauri kwa SMS na kwenye programu kwa eneo lako, wadi, kikundi au mkulima mmoja.",
    keywords: ["ushauri", "ushauri wa kilimo", "sms", "tuma kwa wakulima", "tuma", "advice", "advisory"],
    steps: [
      { title: "Fungua Tuma ushauri", body: ["Fungua **Tuma ushauri** kwenye menyu (au kitufe cha **Tuma ushauri** kwenye **Eneo langu**, au **Tuma ushauri kwa mkulima huyu** kwenye ukurasa wa mkulima)."] },
      {
        title: "Chagua atakayeupata",
        body: ["Chini ya **Nani aupate?** (1) chagua eneo lako lote, kaunti ndogo moja, wadi moja, kikundi kimoja, au mkulima mmoja. Skrini inaonyesha utawafikia wakulima wangapi, kwa SMS na kwenye programu."],
        figure: { kind: "shot", id: "o-advice", alt: "Tuma ushauri: Nani aupate? (1), Kichwa (2) na Ujumbe (3)." },
      },
      { title: "Andika ushauri", body: ["Chagua mada, andika **Kichwa** (2) na **Ujumbe** (3). Andika kwa lugha wakulima wanayoisoma (Kiswahili kwa wengi). Kihesabu kinaonyesha herufi na SMS ngapi (herufi 160 ni SMS moja)."] },
      { title: "Utume", body: ["Bonyeza **Tuma kwa wakulima …**. Kwa zaidi ya watu 20 unaulizwa uangalie tena kabla haujaenda."] },
    ],
    callouts: [
      { tone: "warning", text: "SMS haiwezi kurudishwa. Angalia eneo na maneno kabla ya kutuma." },
      { tone: "note", text: "**Ushauri uliotumwa** inaorodhesha ulichotuma na uliwafikia wangapi. Wakulima wanaupata pia kwenye **Zaidi** → **Ushauri** na kwenye USSD (**7**)." },
    ],
    action: { label: "Fungua Tuma ushauri", to: "/dashboard/county-officer/advisory" },
    related: ["officer-farmers", "farmer-advice"],
    legacyIds: [`${O}#9-send-advice-to-farmers`],
  },
  {
    id: "officer-trouble",
    audience: AUD,
    category: "problems",
    title: "Afisa: kusajili wakulima na matatizo",
    summary: "Wakulima wanasajiliwaje, hakuna wakulima wanaoonekana, migogoro ya malipo na USSD iliyofungwa.",
    keywords: ["sajili mkulima", "hakuna wakulima", "eneo halijawekwa", "mgogoro", "imefungwa", "tatizo"],
    points: [
      { title: "Namsajilije mkulima?", body: ["Wakulima hawawezi kujisajili wenyewe. Tuma jina, simu, kaunti, kaunti ndogo, wadi, kijiji na kikundi kwa wafanyakazi wa OFSP Marketplace, wanaomwongeza chini ya **Watumiaji**. Mkulima anapata nenosiri kwa SMS na anaweza pia kutumia USSD **{{ussd}}**."] },
      { title: "Sioni wakulima", body: ["Eneo lako bado halijawekwa. Mwombe msimamizi aweke eneo unaloweza kuona kwenye akaunti yako."] },
      { title: "Mkulima anaripoti mgogoro wa malipo", body: ["Mkulima anabonyeza **Sijapokea** kwenye agizo (au **2** kwenye USSD), na ofisi inawapigia pande zote mbili. Mwambie mkulima asithibitishe malipo ambayo hajapokea."] },
      { title: "Mkulima amefungiwa USSD", body: ["Baada ya PIN 3 zisizo sahihi inafunguka baada ya dakika 30. PIN iliyosahaulika inabadilishwa na huduma ya OFSP."] },
    ],
    related: ["officer-area", "ussd-trouble"],
    legacyIds: [`${O}#10-registering-farmers`, `${O}#12-if-something-goes-wrong`],
  },
];
