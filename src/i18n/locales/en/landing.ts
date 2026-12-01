/**
 * Namespace "landing": the public landing page (public/landing-page.html).
 * The page is static (no React, fast on 2G); `npm run build:landing` renders
 * it from scripts/landing/landing.template.html with these strings (en + sw).
 * Plain, benefit-first words; no made-up activity or numbers.
 */
const landing = {
  meta: {
    title: "OFSP Marketplace — sell and buy orange sweet potatoes in Machakos",
    description: "Farmers in Machakos sell orange-fleshed sweet potatoes straight to buyers, get paid on M-Pesa and get produce collected at the Kangundo centre.",
  },
  nav: {
    skip: "Skip to main content",
    login: "Log in",
    language: "Language",
    howItWorks: "How it works",
    buyers: "For buyers",
    join: "How to join",
  },
  hero: {
    title: "Sell your sweet potatoes at a fair price. Get paid on M-Pesa.",
    body: "OFSP Marketplace connects orange-fleshed sweet potato farmers in Machakos with buyers. You see the price first, the buyer pays you directly, and the collection centre weighs and grades your harvest.",
    dial: "Dial {code}",
    dialHint: "Works on any phone, no internet needed.",
    login: "Log in",
    phoneCaption: "What you see when you dial {code}",
  },
  ussd: {
    title: "OFSP Marketplace",
    items: "1. My orders|2. My payments|3. Collection|4. Market prices|5. Buyer requests|6. Buy vines/inputs|7. Farming advice|8. Language",
    reply: "Reply",
  },
  steps: {
    title: "How it works for farmers",
    one: "List your harvest",
    oneBody: "Add how many kg you have and your price, on the app or with your lead farmer.",
    two: "Accept the order",
    twoBody: "A buyer orders. You get an SMS and accept or decline.",
    three: "Get paid on M-Pesa",
    threeBody: "The buyer pays you directly. Check your M-Pesa and confirm the money arrived.",
    four: "Produce collected",
    fourBody: "Bring it to the Kangundo collection centre or book a pickup. The centre weighs and grades it.",
  },
  buyers: {
    title: "For buyers: graded sweet potatoes at a known price",
    one: "See the price per kg, the kg left, the grade and the farmer before you order.",
    two: "Pay the farmer directly on M-Pesa after they accept. No fees.",
    three: "Collect at the Kangundo centre or ask for delivery.",
    four: "Post what you need and farmers send you offers.",
    login: "Log in to buy",
  },
  join: {
    title: "How to join",
    farmers: "Farmers",
    farmersBody: "Ask your lead farmer or the extension officer in your ward to register you. Then dial {code} or log in here.",
    buyers: "Buyers and partners",
    buyersBody: "Processors, traders, transporters and input sellers: we open your account for you.",
    callUs: "Call {phone}",
    contact: "How to contact us",
  },
  footer: {
    supported: "Supported by",
    pilot: "Pilot in Kangundo, Machakos County, Kenya.",
  },
};

export default landing;
