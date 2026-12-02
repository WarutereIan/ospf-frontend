import type { HelpGuide } from "../../types.ts";

const B = "USER_GUIDE_BUYER";

/** Buyer guides. */
export const buyer: HelpGuide[] = [
  {
    id: "buyer-find",
    audience: ["buyer"],
    category: "b-buying",
    title: "Find sweet potatoes",
    summary: "Search and filter produce for sale, and see where it came from.",
    keywords: ["buy", "marketplace", "search", "filter", "variety", "grade", "price", "origin", "traceability", "where it came from", "nunua"],
    hero: { kind: "illustration", name: "sweet-potatoes", alt: "" },
    steps: [
      {
        title: "Open Buy",
        body: ["Open **Buy**. Each card shows the variety, grade, type, price per kg, kg left, the farmer and their rating, the collection centre and the harvest date."],
        figure: { kind: "shot", id: "b-buy", alt: "Buy: the search box (1), Filters (2), Order (3) and Offer a price (4)." },
      },
      {
        title: "Search or filter",
        body: [
          "Type in the search box (1) (variety, farmer or place), or press **Filters** (2): variety, grade, county, price range, minimum kg and **Sort by**. Press **Show results**.",
        ],
        figure: { kind: "shot", id: "b-filters", alt: "Filters: Variety (1), Sort by (2) and Show results (3)." },
      },
      {
        title: "Check where it came from",
        body: [
          "Press **Where it came from** on a card to see the farmer, farm area, collection centre, the date it was received and the grade given at the centre. Produce marked **Received at the centre** was weighed and graded there.",
        ],
      },
    ],
    action: { label: "Open Buy", to: "/dashboard/buyer/marketplace" },
    related: ["buyer-order", "buyer-offer"],
    legacyIds: [`${B}#3-find-sweet-potatoes`, `${B}#2-where-things-are`],
  },
  {
    id: "buyer-order",
    audience: ["buyer"],
    category: "b-buying",
    title: "Place an order",
    summary: "Order produce for collection at the centre or delivery to you.",
    keywords: ["order", "place order", "buy now", "delivery", "collect at centre", "agizo", "nunua"],
    steps: [
      {
        title: "Press Order",
        body: ["On **Buy**, press **Order** on the card."],
      },
      {
        title: "Say how much",
        body: ["Type **How many kg?** (1), up to what is left."],
        figure: { kind: "shot", id: "b-order", alt: "Order sheet: How many kg? (1), How will you get it? (2) and Place order (3)." },
      },
      {
        title: "Choose how you get it",
        body: [
          "Under **How will you get it?** (2): **I will collect at the centre** (you pick it up when it is ready), or **Deliver to me** (a transporter brings it; type the **Delivery address** and **County**, and agree the transport cost with the driver).",
        ],
      },
      {
        title: "Place the order",
        body: ["Add a **Note to the farmer** if needed and press **Place order — KSh …** (3). The farmer gets an SMS."],
      },
      {
        title: "Follow it in Orders",
        body: [
          "**Orders** groups your orders (1) into **Active**, **Ready**, **Done** and **Cancelled**, with **To rate** when you have orders to rate. Each order (2) shows its progress: **Accepted** → **Paid** → **Ready at centre** → **Received** (or **On the way** for deliveries).",
        ],
        figure: { kind: "shot", id: "b-orders", alt: "Orders: the groups (1) and an order (2)." },
      },
    ],
    callouts: [{ tone: "note", text: "You never pay before the farmer accepts. To cancel before paying, open the order and press **Cancel order**." }],
    action: { label: "Open Buy", to: "/dashboard/buyer/marketplace" },
    related: ["buyer-pay", "buyer-find"],
    legacyIds: [`${B}#4-place-an-order`],
  },
  {
    id: "buyer-pay",
    audience: ["buyer"],
    category: "b-paying",
    title: "Pay the farmer",
    summary: "Pay the farmer directly by M-Pesa or bank, then tell the app the payment code.",
    keywords: ["pay", "payment", "mpesa", "bank transfer", "transaction code", "pay farmer", "lipa", "malipo"],
    hero: { kind: "illustration", name: "money-direct", alt: "" },
    intro: [
      "You pay the farmer directly, off the platform. OFSP Marketplace never holds money and charges no fee. You then tell the app the payment code so the farmer can check it.",
    ],
    steps: [
      {
        title: "Open the accepted order",
        body: ["When the farmer accepts, you get an SMS and the order shows **Accepted — pay …** (1). Open it and press **Pay KSh …** (2)."],
        figure: { kind: "shot", id: "b-order-pay", alt: "An accepted order: Accepted — pay … (1) and Pay KSh … (2)." },
      },
      {
        title: "Send the money",
        body: ["The sheet shows the **Amount to pay** and the farmer's **M-Pesa number** (1) (**Copy number**). Send the money from your phone or bank."],
        figure: { kind: "shot", id: "b-pay", alt: "Pay sheet: the farmer's M-Pesa number (1), How did you pay? (2), the code (3) and I sent KSh … to … (4)." },
      },
      {
        title: "Type the payment code",
        body: [
          "Choose **How did you pay?** (2): **M-Pesa**, **Bank transfer** or **Cash**. Type the **M-Pesa code** (3) (for example SKX7Y2QW1P) or **Bank reference**, the **Date you paid** and a **Note (optional)**. For cash, the note is needed: who received it and where.",
        ],
      },
      {
        title: "Tell the farmer you paid",
        body: [
          "Press **I sent KSh … to …** (4). The order shows that you paid and are waiting for the farmer to confirm. Then the centre prepares your order.",
        ],
      },
    ],
    callouts: [
      { tone: "warning", text: "Type the code exactly as in your M-Pesa SMS. A code can only be used once." },
      { tone: "note", text: "If the farmer has no M-Pesa number, the sheet says so: call the farmer to agree how to pay." },
    ],
    related: ["buyer-collect", "buyer-delivery", "buyer-payments"],
    legacyIds: [`${B}#5-the-money-moment-pay-the-farmer`],
  },
  {
    id: "buyer-collect",
    audience: ["buyer"],
    category: "b-paying",
    title: "Collect at the centre with your pickup code",
    summary: "Your order is ready: go to the centre and give your 6-digit pickup code.",
    keywords: ["pickup code", "collect", "ready at centre", "collection", "code", "hand over", "namba ya kuchukua"],
    hero: { kind: "illustration", name: "pickup-code", alt: "" },
    steps: [
      {
        title: "Wait for Ready at the centre",
        body: ["You get an SMS and the order shows *Ready at the centre — go and collect*. **Track** lists it too."],
      },
      {
        title: "Open the order",
        body: ["It shows **Your pickup code** (1) (6 digits) and the centre contact."],
        figure: { kind: "shot", id: "b-order-ready", alt: "Ready at the centre: Your pickup code (1) and I collected it — all good (2)." },
      },
      {
        title: "Give the code at the centre",
        body: [
          "At the centre, give the order number and tell the staff your pickup code. The centre needs the code to hand the produce over.",
        ],
      },
      {
        title: "Confirm you have it",
        body: ["When you have it and all is well, press **I collected it — all good** (2), then **Yes — all good**. This completes the order."],
      },
    ],
    callouts: [
      { tone: "warning", text: "Do not share the code before you are at the centre. If someone collects for you without the code, the centre records their name, phone and ID number, and you get an SMS saying who collected it. If that was not you or your agent, call the centre at once." },
    ],
    related: ["buyer-confirm", "buyer-pay"],
    legacyIds: [`${B}#6-collect-at-the-centre-with-your-pickup-code`],
  },
  {
    id: "buyer-delivery",
    audience: ["buyer"],
    category: "b-paying",
    title: "Get your order delivered",
    summary: "Follow a Deliver to me order: the driver, updates and confirming you received it.",
    keywords: ["delivery", "track", "driver", "transporter", "on the way", "delivered", "usafiri"],
    hero: { kind: "illustration", name: "delivery-door", alt: "" },
    steps: [
      {
        title: "Wait for a transporter",
        body: ["After payment is confirmed and the centre releases the produce, a transporter takes the job. **Track** shows the order (1): who will deliver it, the **Transport cost agreed** and **Call driver**."],
        figure: { kind: "shot", id: "b-track", alt: "Track: an order on its way (1)." },
      },
      {
        title: "Follow the updates",
        body: ["The driver sends updates: where they are and the expected arrival time."],
      },
      {
        title: "Confirm you received it",
        body: ["When the driver marks it delivered, the order shows *Delivered — tell us you received it*. Press **I received it**, then **Yes — all good**."],
      },
    ],
    callouts: [{ tone: "note", text: "You pay the transporter directly, as agreed with them." }],
    action: { label: "Open Track", to: "/dashboard/buyer/deliveries" },
    related: ["buyer-confirm", "buyer-collect"],
    legacyIds: [`${B}#7-delivery-to-you`],
  },
  {
    id: "buyer-confirm",
    audience: ["buyer"],
    category: "b-paying",
    title: "Report a problem, rate the farmer or cancel",
    summary: "What to do after collection or delivery, and how to cancel before paying.",
    keywords: ["problem", "dispute", "something wrong", "rate", "rating", "stars", "cancel order", "tatizo"],
    points: [
      {
        title: "Everything is fine",
        body: ["Press **I collected it — all good** or **I received it**, then **Yes — all good**."],
      },
      {
        title: "Something is wrong (less weight, bad quality)",
        body: ["Press **Something is wrong**, write **What happened?** and press **Report the problem**. The order stays open and we call you and the farmer. Do not press **Yes — all good** until it is sorted out."],
      },
      {
        title: "How do I rate the farmer?",
        body: ["After the order is done, the **Rate …** sheet opens (also from the order or **To rate** in **Orders**). Choose 1 to 5 stars, add a **Comment (optional)** and press **Send rating**."],
      },
      {
        title: "How do I cancel?",
        body: ["Before paying, open the order, press **Cancel order**, choose a reason and confirm. If you already paid, call us."],
      },
    ],
    related: ["buyer-collect", "buyer-delivery", "buyer-trouble"],
    legacyIds: [`${B}#8-confirm-report-a-problem-and-rate`],
  },
  {
    id: "buyer-offer",
    audience: ["buyer"],
    category: "b-sourcing",
    title: "Offer your own price",
    summary: "Offer a price on produce for sale and agree with the farmer.",
    keywords: ["offer price", "negotiate", "bargain", "counter", "price offer", "ofa ya bei"],
    hero: { kind: "illustration", name: "price-offer", alt: "" },
    steps: [
      {
        title: "Press Offer a price",
        body: ["On **Buy**, press **Offer a price** on the card."],
      },
      {
        title: "Type your offer",
        body: ["Type **Your price per kg (KSh)** (1), **How many kg?** (2) and a **Message (optional)**. The sheet shows the total. Press **Send offer** (3)."],
        figure: { kind: "shot", id: "b-offer", alt: "Offer a price: Your price per kg (KSh) (1), How many kg? (2) and Send offer (3)." },
      },
      {
        title: "Wait for the farmer",
        body: ["The farmer has 48 hours to accept, decline or offer another price. Follow it in **More** → **Price offers**. When the farmer answers, it is your turn."],
      },
      {
        title: "Answer the farmer",
        body: [
          "Open the offer and choose **Accept KSh …** (then choose how you get it), **Offer another price** or **Decline**. You can also **Withdraw my offer** while you wait. An agreed price makes an order: pay the farmer as usual.",
        ],
      },
    ],
    action: { label: "Open Price offers", to: "/dashboard/buyer/negotiations" },
    related: ["buyer-pay", "buyer-request"],
    legacyIds: [`${B}#9-offer-a-price-on-produce`],
  },
  {
    id: "buyer-request",
    audience: ["buyer"],
    category: "b-sourcing",
    title: "Post a request (with or without documents)",
    summary: "Tell farmers what you need; switch on formal quotes when you need documents.",
    keywords: ["request", "sourcing", "tender", "rfq", "quote", "documents", "bulk order", "repeat", "recurring", "ombi"],
    hero: { kind: "illustration", name: "documents", alt: "" },
    intro: ["All sourcing goes through **Requests**: a simple request, or a formal quote with documents that works like a small tender."],
    steps: [
      {
        title: "Start a new request",
        body: ["Open **Requests** and press **New request** (1)."],
        figure: { kind: "shot", id: "b-requests", alt: "Requests: New request (1) and a request (2)." },
      },
      {
        title: "Say what you need",
        body: ["Choose the type, variety and grade (1), type **How many kg?** (2) and press **Next** (3). Then choose the date you need it by, where to deliver, and if you want your price per kg and a note for farmers."],
        figure: { kind: "shot", id: "b-request-new", alt: "New request, first step: what you need (1), How many kg? (2) and Next (3)." },
      },
      {
        title: "Choose documents or not",
        body: [
          "The app asks *Do you need documents or a formal quote?* Say yes when you want farmers to price against your documents: attach them (specifications or terms: PDF, Word, Excel or a photo), choose the closing date for quotes (before the day you need it) and, if you want, a target price.",
        ],
        figure: { kind: "illustration", name: "documents", alt: "A request with documents attached and a closing date." },
      },
      {
        title: "Choose if it repeats",
        body: ["Choose once, every week, every 2 weeks or every month, and the date to repeat until. Repeating works for both kinds: it opens again on that schedule and farmers get a message each time."],
      },
      {
        title: "Post it",
        body: ["Post the request. Farmers who grow the variety get an SMS. In their list, requests with documents are tagged **Has documents**."],
      },
    ],
    action: { label: "Open Requests", to: "/dashboard/buyer/sourcing-requests" },
    related: ["buyer-choose", "buyer-offer"],
    legacyIds: [`${B}#10-requests-tell-farmers-what-you-need`, `${B}#post-a-request`],
  },
  {
    id: "buyer-choose",
    audience: ["buyer"],
    category: "b-sourcing",
    title: "Compare farmers' prices and choose",
    summary: "Accept offers on a request, or award formal quotes by kg, and manage repeats.",
    keywords: ["compare", "award", "accept offer", "quotes", "choose farmer", "close request", "repeat settings", "linganisha"],
    points: [
      {
        title: "Simple request: accept an offer",
        body: [
          "Open the request. Each offer (1) shows the farmer, kg, price, total, grade, date and note, and whether it is within your price. Press **Accept offer** (2) and confirm, or **Reject** with a reason.",
        ],
        figure: { kind: "shot", id: "b-request-offers", alt: "Offers on a request: an offer (1) and Accept offer (2)." },
      },
      {
        title: "Formal quote: award by kg",
        body: [
          "Sort the quotes (lowest price, best rating, most kg, newest), tick each farmer you want and type how many kg from that farmer (you can buy part of a quote), then award. You can award again while you still need kg; say when you have enough. An order is made for each farmer at their price, and the others are told they were not chosen.",
        ],
      },
      {
        title: "Then what?",
        body: ["Each accepted price becomes an order. Pay each farmer once the order is accepted, as usual."],
      },
      {
        title: "How do I stop or pause it?",
        body: ["On the request card: **Repeat settings** (pause, resume or stop repeating) and **Close request** (no new offers). For a formal quote you can add or remove documents while it is open, stop taking quotes early, or cancel it."],
      },
    ],
    action: { label: "Open Requests", to: "/dashboard/buyer/sourcing-requests" },
    related: ["buyer-request", "buyer-pay"],
    legacyIds: [`${B}#compare-the-prices-and-choose`, `${B}#manage-a-request`],
  },
  {
    id: "buyer-payments",
    audience: ["buyer"],
    category: "b-paying",
    title: "Payments and Spending",
    summary: "Every payment you declared and what you spent.",
    keywords: ["payments", "spending", "history", "how much spent", "receipts", "matumizi"],
    points: [
      {
        title: "Where are my payments?",
        body: [
          "**More** → **Payments**: the totals (1) confirmed by farmers and waiting for confirmation, and every payment (2) with the code and method, the order and farmer, and its state.",
        ],
        figure: { kind: "shot", id: "b-payments", alt: "Payments: the totals (1) and a payment (2)." },
      },
      {
        title: "How much did I spend?",
        body: ["**More** → **Spending**: this month and last month (1), the last 6 months (money or kilograms, or as a table) and **By variety** (2)."],
        figure: { kind: "shot", id: "b-spending", alt: "Spending: this month (1) and by variety (2)." },
      },
    ],
    action: { label: "Open Payments", to: "/dashboard/buyer/payments" },
    related: ["buyer-pay"],
    legacyIds: [`${B}#11-payments-and-spending`],
  },
  {
    id: "buyer-trouble",
    audience: ["buyer"],
    category: "problems",
    title: "Buyer: when something goes wrong",
    summary: "Payment code refused, the farmer says no money arrived, pickup code problems.",
    keywords: ["problem", "code already used", "dispute", "pickup code not working", "error", "tatizo"],
    points: [
      {
        title: "“This code was already used for another payment.”",
        body: ["Check the code in your M-Pesa message and type it again."],
      },
      {
        title: "“Wait for the farmer to accept the order before paying.”",
        body: ["You can only pay after the farmer accepts."],
      },
      {
        title: "The farmer says the money did not arrive",
        body: ["The order shows *Problem reported — we will call you*. Keep your M-Pesa or bank message; our team calls you both."],
      },
      {
        title: "The pickup code does not work at the centre",
        body: ["Check it on the order page (**Your pickup code**). Without the code, the centre records the collector's name, phone and ID number, and you get an SMS saying who collected it."],
      },
    ],
    related: ["buyer-pay", "buyer-collect", "login-trouble"],
    legacyIds: [`${B}#14-if-something-goes-wrong`],
  },
];
