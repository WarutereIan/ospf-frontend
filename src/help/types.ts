/**
 * Help guides: one structured source for every place OFSP Marketplace shows
 * help — the in-app help centre (/dashboard/help), the "How do I…?" panel on
 * busy screens, the public help for signed-out people (/help), and the
 * generated user guides in docs/user-guides (markdown + PDF).
 *
 * Guides are written once per language (src/help/content/{en,sw}); the two
 * languages share ids, categories, figures and marks (tests check it).
 *
 * Inline text markup (kept tiny so search can index plain text):
 *   **Accept order**   a button or label exactly as on screen (bold)
 *   *Being collected*  a term being explained, or a status word (italic)
 *   (2)                mark 2 on the step's screenshot (single digit)
 *   {{ussd}}           a value filled in by the page (HelpValues)
 *
 * This file must stay dependency-free (Node runs it for tests and docs).
 */

export type HelpLanguage = "en" | "sw";

/**
 * Who may read a guide. `public` is shown to signed-out people too;
 * `everyone` to every signed-in role. Staff and admins may read every guide
 * (they help the people who call them).
 */
export type HelpAudience =
  | "public"
  | "everyone"
  | "farmer"
  | "lead_farmer"
  | "buyer"
  | "centre"
  | "transporter"
  | "input"
  | "officer"
  | "staff"
  | "admin";

/** Topic groups shown as cards on the help index, by what the reader is doing. */
export const CATEGORY_IDS = [
  "start",
  "f-orders",
  "f-selling",
  "f-pickups",
  "f-buyers",
  "f-more",
  "ussd",
  "lead",
  "b-buying",
  "b-paying",
  "b-sourcing",
  "c-receiving",
  "c-orders",
  "c-stock",
  "t-trips",
  "t-jobs",
  "i-shop",
  "o-area",
  "s-people",
  "s-setup",
  "s-records",
  "s-admin",
  "problems",
] as const;
export type HelpCategory = (typeof CATEGORY_IDS)[number];

/**
 * Drawn illustrations: real-world moments the app can't screenshot.
 * name → what it shows (the brief for whoever draws it).
 */
export const ILLUSTRATIONS = {
  "hero-help": "A farmer holding a phone with a question mark bubble, a sweet-potato crate beside her",
  "hero-ussd": "A simple feature phone showing a numbered menu, with a signal icon and *789*3030#",
  "sign-in": "A phone showing a sign-in form with a padlock",
  "mpesa-sms": "A phone with an M-Pesa SMS (amount and a code) and a green tick",
  "money-direct": "Money going straight from a buyer's phone to a farmer's phone, no middleman",
  "sweet-potatoes": "A crate of orange-fleshed sweet potatoes with one root cut open, deep orange",
  "truck-pickup": "A small lorry at a farm gate loading sacks of sweet potatoes",
  "scale-weighing": "A sack on a platform scale at a collection centre, with a grade tag",
  "batch-bags": "Sacks with a short batch code written on them (KNG-0212-07) and a QR receipt",
  "pickup-code": "A buyer showing a 6-digit code on a phone to a centre worker across a counter",
  "delivery-door": "A driver handing a sack to a buyer at a shop door, with a camera icon for the proof photo",
  "buyer-request": "A buyer's clipboard listing kg and a price, with farmers' price tags coming in",
  "documents": "A request with document pages attached (specification, terms) and a closing date",
  "price-offer": "Two price tags with arrows between them (offer and counter-offer)",
  "approve-listing": "A lead farmer checking a listing card with a photo, ticking it",
  "input-shop": "A farm-input shop counter with vine cuttings bundles and a fertiliser bag",
  "officer-advice": "An extension officer sending an SMS to many farmers' phones",
  "office-desk": "An office computer with charts, a user list and a phone",
  "reports-chart": "A report sheet with a bar chart and a CSV/PDF download arrow",
  "offline": "A phone with a crossed-out signal and a cloud, with a retry arrow",
  "receipt-qr": "A paper receipt with a QR code being scanned by a phone",
  "stock-age": "Three sacks labelled fresh, ageing and critical with a calendar",
  "ward-transfer": "A lorry going from a small ward centre to a bigger main centre",
  "group-people": "A group of farmers standing together with a leader holding a phone",
} as const;
export type IllustrationName = keyof typeof ILLUSTRATIONS;

/**
 * Screenshots of the real app, made by scripts/help/shots (one recipe per id).
 * id → what it shows and its numbered marks: '(1) …, (2) …'. Writers refer to
 * marks as (1), (2); tests check they exist and were drawn. Every id is shot
 * twice: with the English UI (shots.en.json) and the Kiswahili UI (shots.sw.json).
 */
export const SHOTS = {
  // Account and sign in (signed out unless noted)
  login: "Sign in: (1) Phone number or email, (2) Password, (3) Sign in, (4) Forgot your password?, (5) How to join",
  "how-to-join": "How to join: (1) farmers, with Dial *789*3030#, (2) buyers and partners",
  "forgot-password": "Reset your password: (1) Phone number or email, (2) Send me a code",
  "language-switch": "The top bar: (1) the EN | SW language switch",
  profile: "Profile and language: (1) your name and phone, (2) Language, (3) More about you",
  "more-help": "The More sheet: (1) How-to guides, (2) Dial *789*3030#",
  "help-centre": "The help centre: (1) the search box, (2) topic cards",
  offline: "Home with no network: (1) the offline strip",

  // Farmer
  "f-home": "Home: (1) What needs you, (2) Today's prices",
  "f-home-paid": "A buyer says they paid, on Home: (1) Yes, I received KSh …, (2) I have not received it",
  "f-mpesa": "Your M-Pesa number: (1) the number box, (2) Save M-Pesa number",
  "f-orders": "Orders: (1) the filters, (2) the search box, (3) an order",
  "f-order-new": "A new order: (1) the total, (2) Accept order, (3) Decline order",
  "f-order-decline": "Decline this order?: (1) the reasons, (2) Yes, decline order",
  "f-order-accepted": "An accepted order: (1) Waiting for the buyer to pay, (2) the four steps",
  "f-order-paid": "The buyer says they paid: (1) Buyer says they paid — check your M-Pesa, (2) Yes, I received KSh …, (3) I have not received it",
  "f-pay-confirm": "Did you receive it?: (1) the amount and code, (2) Yes, I received KSh …",
  "f-pay-not-received": "Money not received?: (1) What happened?, (2) Report: I have not received it",
  "f-payments": "Payments: (1) a payment and its state",
  "f-sell": "Sell: (1) Sell produce, (2) My produce",
  "f-sell-what": "Sell form, step 1: (1) Type of produce, (2) the varieties, (3) Next",
  "f-sell-grade": "Sell form, grade and price: (1) Let the centre grade it, (2) Price per kg (KSh)",
  "f-sell-dates": "Sell form, dates: (1) Harvested on, (2) Ready from (optional)",
  "f-sell-check": "Sell form, check: (1) the summary, (2) Put up for sale",
  "f-ready-to-sell": "Produce a centre received, on Home: (1) the price asked, (2) Yes, sell, (3) Change price",
  "f-my-produce": "My produce: (1) the search box, (2) the filters, (3) a listing",
  "f-returned": "A returned listing: (1) Lead farmer says, (2) Change price and send again",
  "f-pickups": "Pickups: (1) My pickups, (2) Book this pickup",
  "f-pickup-book": "Book a pickup: (1) How many kg?, (2) Where should the truck pick it up?, (3) Book pickup",
  "f-pickup-collected": "Your produce was collected?: (1) the variety, (2) the grade (optional), (3) Yes, it was collected",
  "f-pickup-receipt": "Pickup receipt: (1) the batch, (2) the QR code",
  "f-requests": "Buyers looking for produce: (1) a request, (2) Send your price",
  "f-request-price": "Send your price: (1) How many kg, (2) your price per kg, (3) the send button",
  "f-rfq": "A request with documents: (1) the closing date, (2) the buyer's documents",
  "f-offer": "A price offer: (1) the buyer's price, (2) Accept, (3) Offer another price, (4) Decline",
  "f-sales": "My sales: (1) this month, (2) Money (KSh) / Kilograms",
  "f-inputs": "Buy vines and inputs: (1) a product, (2) Order",
  "f-input-order": "Order an input: (1) how many, (2) How will you get it?, (3) Send order",
  "f-advice": "Advice: (1) a message from your officer",

  // Lead farmer
  "l-home": "Lead farmer Home: (1) listings to check, (2) Check listings",
  "l-approvals": "Approvals: (1) To check, (2) the market price, (3) Approve, (4) Return to farmer",
  "l-approve": "Approve this listing?: (1) what buyers will see, (2) Yes, approve",
  "l-return": "Return to farmer: (1) the reasons, (2) Comment (optional), (3) Return listing",

  // Buyer
  "b-buy": "Buy: (1) the search box, (2) Filters, (3) Order, (4) Offer a price",
  "b-filters": "Filters: (1) Variety, (2) Sort by, (3) Show results",
  "b-order": "Order sheet: (1) How many kg?, (2) How will you get it?, (3) Place order",
  "b-orders": "Orders: (1) the groups, (2) an order",
  "b-order-pay": "An accepted order: (1) Accepted — pay …, (2) Pay KSh …",
  "b-pay": "Pay sheet: (1) the farmer's M-Pesa number, (2) How did you pay?, (3) the code, (4) I sent …, (5) Send — I have paid",
  "b-order-ready": "Ready at the centre: (1) Your pickup code, (2) I collected it — all good",
  "b-track": "Track: (1) an order on its way",
  "b-offer": "Offer a price: (1) Your price per kg (KSh), (2) How many kg?, (3) Send offer",
  "b-requests": "Requests: (1) New request, (2) a request",
  "b-request-new": "New request, step 1: (1) what you need, (2) How many kg?, (3) Next",
  "b-request-offers": "Offers on a request: (1) an offer, (2) Accept offer",
  "b-payments": "Payments: (1) the totals, (2) a payment",
  "b-spending": "Spending: (1) this month, (2) by variety",

  // Collection centre
  "c-today": "Today: (1) in and out today, (2) age of the stock, (3) your work",
  "c-stock-in": "Stock in: (1) Record a delivery, (2) Deliveries to weigh",
  "c-walkin": "Record a delivery: (1) Farmer (Optional), (2) Variety, (3) Weight on the scale (kg)",
  "c-walkin-saved": "Delivery saved: (1) the batch code, (2) Show receipt",
  "c-checklist": "Grade with the checklist: (1) the checks, (2) Use Grade …",
  "c-orders": "Orders: (1) the filters, (2) Open order",
  "c-order": "An order at the centre: (1) the steps, (2) the next action",
  "c-release": "Release sheet: (1) Take it from batch, (2) Quantity to release, (3) Release … kg",
  "c-collect": "Hand over to the buyer: (1) Buyer's pickup code, (2) the button that records the hand-over",
  "c-matching": "Match orders to stock: (1) the totals, (2) Set aside stock",
  "c-stock": "Stock: (1) the age bands, (2) Search, (3) a batch",
  "c-loss": "Record loss: (1) How many kg were lost?, (2) What happened?, (3) Record loss",
  "c-stock-out": "Stock out: (1) Record a local sale, (2) Send to the main centre",
  "c-receive-ward": "Receive from ward: (1) On the way to you, (2) Receive … kg",
  "c-reports": "Reports: (1) the period, (2) the tabs, (3) Download CSV",
  "c-farmers": "Farmers: (1) the totals, (2) Find a farmer",

  // Transporter
  "t-jobs": "Jobs: (1) My jobs, (2) New jobs you can take",
  "t-trips": "Pickup schedules: (1) Create a pickup trip, (2) a trip",
  "t-trip-new": "Create a pickup trip: (1) Centre, (2) Route, (3) Space on the truck (kg)",
  "t-trip": "A trip: (1) To collect, (2) Change trip, (3) Cancel trip",
  "t-earnings": "Earnings: (1) the period, (2) the totals",

  // Input provider
  "i-orders": "Orders: (1) Search, (2) an order",
  "i-products": "Products: (1) Add a product, (2) a product",
  "i-product-form": "Add a product: (1) Name, (2) Price per unit (KSh), (3) Save product",
  "i-customers": "Customers: (1) Find a customer, (2) a customer",
  "i-sales": "Sales: (1) This month, (2) Still to be paid",

  // Extension officer (desk)
  "o-area": "My area this week: (1) last 7 days, (2) Reports for your area",
  "o-farmers": "Farmers: (1) Find a farmer, (2) Filter, (3) Download farmers (CSV)",
  "o-quality": "Quality standards: (1) the filters, (2) Download CSV",
  "o-advice": "Advisory: (1) Who should get it?, (2) Title, (3) Message",
  "o-centres": "Collection centres: (1) the totals, (2) a centre",

  // Staff and admin (desk)
  "s-home": "Staff home: (1) This month, (2) Programme targets",
  "s-users": "Users: (1) Search, (2) Add a user",
  "s-add-user": "Add a user: (1) Role, (2) First name, (3) Create user",
  "s-messages": "Messages to users: (1) Who should get it?, (2) Message in English, (3) Kiswahili version",
  "s-groups": "Farmer groups: (1) Create a group, (2) a group",
  "s-centres": "Collection centres: (1) Add a collection centre, (2) a centre",
  "s-locations": "Locations: (1) the tabs, (2) Add",
  "s-produce": "Produce settings: (1) the tabs",
  "s-logs": "Activity logs: (1) the filters, (2) Download CSV",
  "s-reports": "Reports: (1) Report, (2) Make report",
  "s-approvals": "Listing approvals: (1) a listing, (2) Approve",
  "a-targets": "Set targets: (1) the targets, (2) Save targets",
} as const;
export type ShotId = keyof typeof SHOTS;

/**
 * USSD screens, rendered from the backend's real USSD texts
 * (src/help/ussd-screens.json, made by `npm run help:ussd`).
 */
export const USSD_SCREENS = [
  "pinSetup",
  "pinEnter",
  "pinWrong",
  "pinLocked",
  "main",
  "orders",
  "orderNew",
  "orderPaid",
  "disputeAsk",
  "payments",
  "pickupsMenu",
  "dates",
  "pickupConfirm",
  "bookingDetail",
  "grade",
  "prices",
  "requestDetail",
  "offerConfirm",
  "inputDetail",
  "advice",
  "language",
  "produce",
  "producePriceConfirm",
  "produceAwaiting",
] as const;
export type UssdScreenId = (typeof USSD_SCREENS)[number];

export type HelpFigure =
  | { kind: "illustration"; name: IllustrationName; alt: string; caption?: string }
  | { kind: "shot"; id: ShotId; alt: string; caption?: string }
  | { kind: "ussd"; screen: UssdScreenId; alt: string; caption?: string };

export type HelpStep = {
  /** Short, verb first, no full stop: "Check the money arrived". */
  title: string;
  body: string[];
  figure?: HelpFigure;
};

export type HelpPoint = { title: string; body: string[]; figure?: HelpFigure };

export type HelpCallout = { tone: "tip" | "warning" | "note"; text: string };

/** Live blocks a guide shows (rendered by the page). */
export type HelpEmbed = "contacts" | "ussd-keys";

export type HelpGuide = {
  /** URL slug: /dashboard/help/<id>. Stable forever; old ids go in legacyIds. */
  id: string;
  audience: HelpAudience[];
  category: HelpCategory;
  title: string;
  /** One sentence: when you'd read this. Shown in lists and search results. */
  summary: string;
  /** Words people search with that aren't in the title (spellings, slang, symptoms, the other language). */
  keywords: string[];
  hero?: HelpFigure;
  intro?: string[];
  /** A process, in order (3–7). */
  steps?: HelpStep[];
  /** "What if" answers, titled as the reader's question. */
  points?: HelpPoint[];
  callouts?: HelpCallout[];
  embed?: HelpEmbed;
  /** The screen this guide is about, shown to roles that can open it. */
  action?: { label: string; to: string };
  /** 1–3 guide ids. */
  related?: string[];
  /** Old anchors (sections of the earlier markdown guides) that land here. */
  legacyIds?: string[];
};

export type HelpCategoryInfo = {
  id: HelpCategory;
  title: string;
  summary: string;
  illustration: IllustrationName;
};

export type HelpContent = { guides: HelpGuide[]; categories: HelpCategoryInfo[] };

export type HelpValues = Record<string, string | number>;

/** Generated by the screenshot runner (JSON manifest per language). */
export type ShotFile = {
  src: string;
  width: number;
  height: number;
  marks: Array<{ n: number; x: number; y: number; w: number; h: number }>;
};
