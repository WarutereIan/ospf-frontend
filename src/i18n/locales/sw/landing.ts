/** Kiswahili for namespace "landing" — DRAFT, pending native-speaker review. */
import type { PartialMessages } from "../../types";
import type en from "../en/landing";

const landing: PartialMessages<typeof en> = {
  meta: {
    title: "OFSP Marketplace — uza na ununue viazi vitamu vya chungwa Machakos",
    description: "Wakulima wa Machakos wanauza viazi vitamu vya rangi ya chungwa moja kwa moja kwa wanunuzi, wanalipwa kwa M-Pesa na mazao yanakusanywa kituo cha Kangundo.",
  },
  nav: {
    skip: "Ruka hadi maudhui",
    login: "Ingia",
    language: "Lugha",
    howItWorks: "Jinsi inavyofanya kazi",
    buyers: "Kwa wanunuzi",
    join: "Jinsi ya kujiunga",
  },
  hero: {
    title: "Uza viazi vyako vitamu kwa bei nzuri. Lipwa kwa M-Pesa.",
    body: "OFSP Marketplace inaunganisha wakulima wa viazi vitamu vya chungwa wa Machakos na wanunuzi. Unaona bei kwanza, mnunuzi anakulipa moja kwa moja, na kituo cha kukusanya kinapima na kupanga daraja la mavuno yako.",
    dial: "Piga {code}",
    dialHint: "Inafanya kazi kwa simu yoyote, bila intaneti.",
    login: "Ingia",
    phoneCaption: "Unachoona ukipiga {code}",
  },
  ussd: {
    title: "OFSP Marketplace",
    items: "1. Maagizo yangu|2. Malipo yangu|3. Ukusanyaji|4. Bei za soko|5. Maombi ya wanunuzi|6. Nunua miche/pembejeo|7. Ushauri wa kilimo|8. Lugha/Language",
    reply: "Jibu",
  },
  steps: {
    title: "Jinsi inavyofanya kazi kwa wakulima",
    one: "Weka mavuno yako",
    oneBody: "Andika una kilo ngapi na bei yako, kwenye programu au kupitia mkulima kiongozi wako.",
    two: "Kubali agizo",
    twoBody: "Mnunuzi anaagiza. Unapata SMS na unakubali au unakataa.",
    three: "Lipwa kwa M-Pesa",
    threeBody: "Mnunuzi anakulipa moja kwa moja. Angalia M-Pesa yako na uthibitishe pesa zimefika.",
    four: "Mazao yanakusanywa",
    fourBody: "Peleka kituo cha kukusanya cha Kangundo au panga yachukuliwe. Kituo kinapima na kupanga daraja.",
  },
  buyers: {
    title: "Kwa wanunuzi: viazi vitamu vilivyopangwa daraja kwa bei inayojulikana",
    one: "Ona bei kwa kilo, kilo zilizobaki, daraja na mkulima kabla ya kuagiza.",
    two: "Mlipe mkulima moja kwa moja kwa M-Pesa baada ya kukubali. Hakuna ada.",
    three: "Chukua kituo cha Kangundo au uombe uletewe.",
    four: "Weka unachohitaji na wakulima watakutumia ofa.",
    login: "Ingia ununue",
  },
  join: {
    title: "Jinsi ya kujiunga",
    farmers: "Wakulima",
    farmersBody: "Mwombe mkulima kiongozi wako au afisa ugani wa wadi yako akusajili. Kisha piga {code} au uingie hapa.",
    buyers: "Wanunuzi na washirika",
    buyersBody: "Wasindikaji, wafanyabiashara, wasafirishaji na wauzaji wa pembejeo: tunakufungulia akaunti.",
    callUs: "Piga {phone}",
    contact: "Jinsi ya kuwasiliana nasi",
  },
  footer: {
    supported: "Kwa ufadhili wa",
    pilot: "Mradi wa majaribio Kangundo, Kaunti ya Machakos, Kenya.",
  },
};

export default landing;
