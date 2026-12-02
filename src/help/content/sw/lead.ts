import type { HelpGuide } from "../../types.ts";

const L = "USER_GUIDE_LEAD_FARMER";

/** Rasimu ya Kiswahili: mkulima kiongozi — kukagua bidhaa za wanakikundi. */
export const lead: HelpGuide[] = [
  {
    id: "lead-check",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Kagua bidhaa ya mwanakikundi",
    summary: "Nini cha kuangalia kabla ya kuidhinisha au kurudisha bidhaa ya kikundi chako.",
    keywords: ["idhini", "idhinisha", "kagua bidhaa", "wanakikundi", "kikundi", "bei ya soko", "approvals"],
    hero: { kind: "illustration", name: "approve-listing", alt: "" },
    intro: ["Mwanakikundi akiweka mazao sokoni, unapata SMS na namba kwenye **Idhini** inaongezeka. Hii inajumuisha mazao aliyopeleka kituoni, mara akishakubali bei."],
    steps: [
      {
        title: "Fungua Idhini",
        body: ["Bonyeza **Idhini** chini, au **Kagua bidhaa** (2) kwenye Mwanzo inapoonyesha ngapi zinasubiri (1)."],
        figure: { kind: "shot", id: "l-home", alt: "Mwanzo wa mkulima kiongozi: bidhaa za kukagua (1) na Kagua bidhaa (2)." },
      },
      {
        title: "Angalia bidhaa",
        body: ["Kichupo cha kukagua (1) kinaorodhesha zinazosubiri. Angalia mkulima na lini alituma (**Piga …** inampigia), aina, daraja, bei kwa kilo na kilo, picha, tarehe ya kuvuna, kituo na maelezo."],
        figure: { kind: "shot", id: "l-approvals", alt: "Idhini: za kukagua (1), bei ya soko (2), Idhinisha (3) na Mrudishie mkulima (4)." },
      },
      { title: "Linganisha bei", body: ["**Soko: KSh …** (2) inaonyesha bei ya leo kutoka mauzo ya karibuni, pamoja na **… juu ya soko**, **… chini ya soko** au **Sawa na soko** (au **Bado hakuna bei ya soko**)."] },
      { title: "Amua", body: ["Bonyeza **Idhinisha** (3) kama yote ni sawa, au **Mrudishie mkulima** (4) kama kuna cha kurekebisha."] },
    ],
    action: { label: "Fungua Idhini", to: "/dashboard/lead-farmer" },
    related: ["lead-approve", "lead-return"],
    legacyIds: [`${L}#3-check-a-listing`, `${L}#2-where-things-are`],
  },
  {
    id: "lead-approve",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Idhinisha bidhaa",
    summary: "Idhinisha bidhaa ya mwanakikundi ili wanunuzi waione na kuiagiza.",
    keywords: ["idhinisha", "ndiyo idhinisha", "kubali bidhaa", "approve"],
    steps: [
      { title: "Bonyeza Idhinisha", body: ["Kwenye bidhaa, bonyeza **Idhinisha**."] },
      {
        title: "Angalia muhtasari",
        body: ["Kisanduku kinaonyesha wanunuzi wataona nini (1), kwa mfano *John Mutua: Kabode, kilo 200 kwa KSh 40 kwa kilo. Wanunuzi wataiona.*"],
        figure: { kind: "shot", id: "l-approve", alt: "Idhinisha bidhaa hii?: wanunuzi wataona nini (1) na Ndiyo, idhinisha (2)." },
      },
      { title: "Bonyeza Ndiyo, idhinisha", body: ["Bonyeza **Ndiyo, idhinisha** (2). Wanunuzi sasa wanaweza kuiagiza na mkulima anapata SMS. Inaonekana kwenye kichupo cha zilizokaguliwa leo."] },
    ],
    callouts: [{ tone: "note", text: "Umeidhinisha kwa makosa? Mpigie mkulima: anaweza **Acha kuuza** kwenye **Mazao yangu**, au ofisi inaweza kusaidia." }],
    action: { label: "Fungua Idhini", to: "/dashboard/lead-farmer" },
    related: ["lead-check", "lead-return"],
    legacyIds: [`${L}#4-approve-a-listing`, `${L}#6-what-you-checked-today`],
  },
  {
    id: "lead-return",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Mrudishie mkulima bidhaa",
    summary: "Rudisha bidhaa pamoja na cha kurekebisha: picha, bei, daraja au kilo.",
    keywords: ["rudisha", "kataa", "rekebisha", "daraja si sahihi", "bei juu", "return"],
    steps: [
      { title: "Bonyeza Mrudishie mkulima", body: ["Kwenye bidhaa, bonyeza **Mrudishie mkulima**."] },
      {
        title: "Chagua cha kurekebisha",
        body: ["Chagua angalau sababu moja (1): **Ongeza picha**, **Bei iko juu sana**, **Daraja si sahihi**, **Kiasi (kilo) si sahihi**."],
        figure: { kind: "shot", id: "l-return", alt: "Mrudishie mkulima: sababu (1), Maoni (si lazima) (2) na Rudisha bidhaa (3)." },
      },
      { title: "Andika maoni", body: ["Andika **Maoni (si lazima)** (2), kwa mfano *viazi kwenye picha vinaonekana daraja B*."] },
      { title: "Irudishe", body: ["Bonyeza **Rudisha bidhaa** (3). Mkulima anapata SMS yenye sababu yako, anarekebisha na kutuma tena; inarudi kwenye za kukagua."] },
    ],
    action: { label: "Fungua Idhini", to: "/dashboard/lead-farmer" },
    related: ["lead-check", "my-produce"],
    legacyIds: [`${L}#5-return-a-listing-to-the-farmer`],
  },
  {
    id: "lead-more",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Mkulima kiongozi: mauzo yako, wakulima wapya na matatizo",
    summary: "Uchukuzi wako uko wapi, wakulima wanajiungaje, na cha kufanya bidhaa ikikosekana.",
    keywords: ["mkulima kiongozi", "sajili mkulima", "bidhaa haipo", "vijiji", "uchukuzi", "ussd"],
    points: [
      { title: "Uchukuzi wangu uko wapi?", body: ["Kwenye simu yako, **Uchukuzi** uko kwenye **Zaidi** (kitufe cha nne chini ni **Idhini**). Mengine yote ni kama kwa mkulima yeyote: kuuza, maagizo, malipo."] },
      { title: "Mkulima anataka kujiunga", body: ["Wakulima hawawezi kufungua akaunti wenyewe. Tuma jina, namba ya simu na kijiji chake kwa afisa ugani wako au ofisi ya OFSP Marketplace. Atapata nenosiri kwa SMS."] },
      { title: "Bidhaa ya mwanakikundi haipo kwenye orodha yangu", body: ["Unaona bidhaa za wakulima wa kikundi chako na vijiji ulivyopewa na ofisi. Kama mkulima wa eneo lako hayupo, iombe ofisi iangalie vijiji vyako au kikundi cha mkulima."] },
      { title: "Naweza kuidhinisha kwa USSD?", body: ["Hapana. Kuidhinisha na kurudisha kunahitaji programu ya mtandaoni. Maagizo yako, malipo, uchukuzi na bei zinafanya kazi kwenye USSD **{{ussd}}**. Mwanakikundi akibadilisha bei ya mazao yaliyoidhinishwa kwa USSD, yanarudi kwako uidhinishe tena."] },
    ],
    related: ["lead-check", "farmer-first-steps", "ussd-start"],
    legacyIds: [`${L}#7-your-own-selling-and-the-money-moment`, `${L}#8-registering-farmers`, `${L}#9-sms-and-ussd`, `${L}#11-if-something-goes-wrong`],
  },
];
