import type { HelpCategoryInfo } from "../../types.ts";

/** Rasimu ya Kiswahili ya mada. */
export const categories: HelpCategoryInfo[] = [
  { id: "start", title: "Akaunti na kuingia", summary: "Kujiunga, kuingia, lugha, wasifu wako na kupata msaada.", illustration: "sign-in" },
  { id: "f-orders", title: "Maagizo na pesa", summary: "Jibu maagizo ya wanunuzi na uhakikishe umelipwa.", illustration: "mpesa-sms" },
  { id: "f-selling", title: "Kuuza mazao yako", summary: "Weka mazao sokoni na uhakikishe bidhaa zako ni sahihi.", illustration: "sweet-potatoes" },
  { id: "f-pickups", title: "Uchukuzi kwenda kituoni", summary: "Weka gari, thibitisha uchukuzi na uhifadhi risiti.", illustration: "truck-pickup" },
  { id: "f-buyers", title: "Wanunuzi wanaotafuta mazao", summary: "Tuma bei yako kwa maombi ya wanunuzi na jibu ofa za bei.", illustration: "buyer-request" },
  { id: "f-more", title: "Mauzo, pembejeo na ushauri", summary: "Mauzo yako, miche na pembejeo, na ushauri wa afisa wako.", illustration: "input-shop" },
  { id: "ussd", title: "Simu ya kawaida: USSD *789*3030#", summary: "Fanya kazi kuu za mkulima kwa simu yoyote, bila intaneti.", illustration: "hero-ussd" },
  { id: "lead", title: "Mkulima kiongozi: idhini", summary: "Kagua mazao ya wanakikundi kabla wanunuzi hawajayaona.", illustration: "approve-listing" },
  { id: "b-buying", title: "Kutafuta na kuagiza", summary: "Tafuta viazi vitamu, ona yalikotoka na uagize.", illustration: "sweet-potatoes" },
  { id: "b-paying", title: "Kulipa na kuchukua", summary: "Mlipe mkulima, chukua kwa namba yako ya kuchukua, letewa.", illustration: "money-direct" },
  { id: "b-sourcing", title: "Maombi na ofa za bei", summary: "Waambie wakulima unachohitaji, linganisha bei na uchague.", illustration: "documents" },
  { id: "c-receiving", title: "Kupokea mazao", summary: "Pima mizigo, panga daraja na utoe risiti.", illustration: "scale-weighing" },
  { id: "c-orders", title: "Maagizo na kukabidhi", summary: "Andaa, toa na kabidhi maagizo kwa namba ya kuchukua.", illustration: "pickup-code" },
  { id: "c-stock", title: "Mzigo, uhamisho na ripoti", summary: "Umri wa mzigo, hasara, mauzo ya hapa, mizigo ya wadi na ripoti.", illustration: "stock-age" },
  { id: "t-trips", title: "Safari za uchukuzi", summary: "Chapisha safari wakulima waweke nafasi na thibitisha uchukuzi.", illustration: "truck-pickup" },
  { id: "t-jobs", title: "Kazi za kuleta na mapato", summary: "Chukua kazi, mpe mteja taarifa, fikisha na ulipwe.", illustration: "delivery-door" },
  { id: "i-shop", title: "Duka lako la pembejeo", summary: "Bidhaa, maagizo, wateja na mauzo.", illustration: "input-shop" },
  { id: "o-area", title: "Eneo lako na ushauri", summary: "Fuatilia wakulima na vituo vya eneo lako na tuma ushauri.", illustration: "officer-advice" },
  { id: "s-people", title: "Akaunti, vikundi na ujumbe", summary: "Fungua akaunti, simamia vikundi, idhinisha bidhaa, tuma ujumbe.", illustration: "group-people" },
  { id: "s-setup", title: "Vituo, maeneo na mazao", summary: "Vituo vya kukusanya, maeneo na mipangilio ya mazao.", illustration: "office-desk" },
  { id: "s-records", title: "Ripoti, kumbukumbu na migogoro", summary: "Takwimu, ripoti, kumbukumbu za shughuli na matatizo ya malipo.", illustration: "reports-chart" },
  { id: "s-admin", title: "Msimamizi tu", summary: "Maeneo, vijiji vya wakulima viongozi, malengo ya mradi na akaunti za wafanyakazi.", illustration: "office-desk" },
  { id: "problems", title: "Tatizo likitokea", summary: "Hakuna mtandao, nenosiri si sahihi, pesa hazijafika na matatizo mengine.", illustration: "offline" },
];
