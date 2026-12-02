import type { HelpGuide } from "../../types.ts";

const F = "USER_GUIDE_FARMER";

/** Farmer guides (web app). Lead farmers read these too. */
export const farmer: HelpGuide[] = [
  {
    id: "farmer-first-steps",
    audience: ["farmer", "lead_farmer"],
    category: "f-orders",
    title: "First things to do",
    summary: "Read this on your first day: add your M-Pesa number and check where you are.",
    keywords: ["start", "new farmer", "setup", "mpesa number", "county", "where things are", "menu", "kuanza"],
    steps: [
      {
        title: "Add your M-Pesa number",
        body: [
          "Buyers send your money to this number. On **Home**, press **Add M-Pesa number**, type the number (1) and press **Save M-Pesa number** (2).",
        ],
        figure: { kind: "shot", id: "f-mpesa", alt: "Your M-Pesa number: the number box (1) and Save M-Pesa number (2)." },
      },
      {
        title: "Check where you are",
        body: [
          "Open **More** → **Profile and language** → **More about you** → **Where you are**. Check your county, sub-county, ward and village. You need a county before you can sell.",
        ],
      },
      {
        title: "Learn the buttons at the bottom",
        body: [
          "**Home**: what needs you today. **Orders**: orders from buyers. **Sell**: put produce up for sale and see what buyers want. **Pickups**: book a truck to the collection centre. **More**: payments, price offers, my sales, vines and inputs, advice, profile, help and sign out.",
          "Lead farmers have **Approvals** at the bottom; their **Pickups** is under **More**.",
        ],
      },
      {
        title: "Turn on alerts if you want",
        body: ["The app can tell you on this phone when a buyer orders or pays. Press **Turn on alerts** when it asks. You get an SMS for each important step anyway."],
      },
    ],
    related: ["farmer-home", "profile", "language"],
    legacyIds: [`${F}#first-things-to-do`, `${F}#2-where-things-are`],
  },
  {
    id: "farmer-home",
    audience: ["farmer", "lead_farmer"],
    category: "f-orders",
    title: "Home: what needs you today",
    summary: "What each card on Home means and which button to press.",
    keywords: ["today", "home screen", "cards", "dashboard", "what to do", "prices today", "mwanzo", "leo"],
    intro: ["Home answers one question: what needs you today? Each card under **What needs you** has one big button. When nothing needs you, Home says **Nothing needs you right now**."],
    points: [
      {
        title: "What are the cards?",
        body: [
          "Each card under **What needs you** (1) has one big button (2). *A buyer says they paid*: check your M-Pesa, then **Yes, I received KSh …** or **I have not received it**.",
          "**New order from …**: press **Accept or decline**. *Sell at KSh …?*: a centre received your produce; say if you want to sell it at that price. **… offers a price**: press **Answer the offer**. **Your … listing was returned**: press **Fix listing**. **Add your M-Pesa number** and **Check your price** help you get paid and sell.",
        ],
        figure: { kind: "shot", id: "f-home", alt: "Home: What needs you (1) and the big button on a card (2)." },
      },
      {
        title: "What is Today's prices?",
        body: [
          "**Today's prices** shows what buyers actually paid for each variety and grade in the last 30 days, as a range. When there are too few sales it says *not enough sales yet*. Use it to choose a fair price.",
        ],
      },
      {
        title: "What else is on Home?",
        body: [
          "**Waiting for the buyer to pay**, your **Next pickup** (**Book a pickup**), buyers looking for produce, **Latest advice** and **This month** (**See my sales**).",
        ],
      },
    ],
    related: ["answer-order", "confirm-payment", "ready-to-sell"],
    legacyIds: [`${F}#3-home-what-needs-you-today`],
  },
  {
    id: "answer-order",
    audience: ["farmer", "lead_farmer"],
    category: "f-orders",
    title: "Answer a new order",
    summary: "A buyer ordered your produce: accept it if you have it, or decline with a reason.",
    keywords: ["accept order", "decline order", "new order", "reject", "buyer ordered", "kubali", "kataa", "agizo jipya"],
    steps: [
      {
        title: "Open the order",
        body: ["You get an SMS and a card on Home. Press **Accept or decline** on Home, or open **Orders** and press the order marked *New order*."],
      },
      {
        title: "Check what the buyer wants",
        body: ["Check the variety, grade, kilograms, the price and the **Total** (1), and how it reaches the buyer."],
        figure: { kind: "shot", id: "f-order-new", alt: "A new order: the total (1), Accept order (2) and Decline order (3)." },
      },
      {
        title: "Accept if you have the produce",
        body: ["Press **Accept order** (2). The buyer is told to pay you, and the order shows *Waiting for the buyer to pay*."],
      },
      {
        title: "Or decline it",
        body: [
          "Press **Decline order**, choose a reason (1) — **I do not have enough produce**, **The price is too low**, **I cannot get it ready in time** or **Another reason** — and press **Yes, decline order** (2).",
        ],
        figure: { kind: "shot", id: "f-order-decline", alt: "Decline this order?: the reasons (1) and Yes, decline order (2)." },
      },
    ],
    callouts: [{ tone: "warning", text: "You cannot undo a decline. If you are not sure, call the buyer first (**Call …** on the order)." }],
    action: { label: "Open Orders", to: "/dashboard/farmer/orders" },
    related: ["confirm-payment", "order-progress", "ussd-orders"],
    legacyIds: [`${F}#4-answer-a-new-order`],
  },
  {
    id: "order-progress",
    audience: ["farmer", "lead_farmer"],
    category: "f-orders",
    title: "Follow an order",
    summary: "What the order steps mean, how to find an order and who to call.",
    keywords: ["order status", "progress", "find order", "search order", "being collected", "done", "hali ya agizo"],
    points: [
      {
        title: "What do the four steps mean?",
        body: [
          "Each order shows *What happens next* and four steps (2): **Accepted** → **Paid** → **Collected** → **Done**. *Waiting for the buyer to pay* (1) means you accepted and the buyer has not paid yet. *Being collected* means the produce is on its way to, or at, the collection centre. *Done — paid and delivered* means the buyer has it.",
        ],
        figure: { kind: "shot", id: "f-order-accepted", alt: "An accepted order: Waiting for the buyer to pay (1) and the four steps (2)." },
      },
      {
        title: "How do I find an order?",
        body: [
          "Open **Orders**. Use the filters (1) **All**, **Needs you**, **In progress** and **Finished**, or type in the search box (2) (**Order number, buyer or variety**). Press an order (3) to open it.",
        ],
        figure: { kind: "shot", id: "f-orders", alt: "Orders: the filters (1), the search box (2) and an order (3)." },
      },
      {
        title: "Who do I call?",
        body: ["On the order, **Call …** phones the buyer and **Call the centre** phones the collection centre."],
      },
    ],
    action: { label: "Open Orders", to: "/dashboard/farmer/orders" },
    related: ["answer-order", "confirm-payment", "book-pickup"],
  },
  {
    id: "confirm-payment",
    audience: ["farmer", "lead_farmer"],
    category: "f-orders",
    title: "Check and confirm a payment",
    summary: "A buyer says they paid you: check your M-Pesa, then confirm or report that the money did not arrive.",
    keywords: ["payment", "paid", "mpesa", "money received", "confirm money", "buyer says paid", "not received", "malipo", "nimepokea", "sijapokea"],
    hero: { kind: "illustration", name: "money-direct", alt: "" },
    intro: [
      "The buyer pays you directly, off the platform: by M-Pesa to your number, by bank transfer, or in cash as you agree. OFSP Marketplace never holds your money and takes no fee. After paying, the buyer types the M-Pesa code in the app, and you check your phone.",
    ],
    steps: [
      {
        title: "Wait for the SMS",
        body: ["You get an SMS like *Sarah Mwangi says they paid KSh 577.50 … (M-Pesa code SKX7Y2QW1P)*. Home and the order show the same: *Buyer says they paid — check your M-Pesa* (1)."],
        figure: { kind: "shot", id: "f-order-paid", alt: "The order says Buyer says they paid — check your M-Pesa (1), with Yes, I received KSh … (2) and I have not received it (3)." },
      },
      {
        title: "Open your M-Pesa messages",
        body: ["Look for the same amount and the same code. Do this before you press anything."],
        figure: { kind: "illustration", name: "mpesa-sms", alt: "A phone showing an M-Pesa message with the amount and the code." },
      },
      {
        title: "If the money is there, confirm",
        body: [
          "Press **Yes, I received KSh …**. Check the amount and code (1), add a note if you want (for example *received in two payments*) and press **Yes, I received KSh …** again (2). The order moves on to *Being collected*.",
        ],
        figure: { kind: "shot", id: "f-pay-confirm", alt: "Did you receive it?: the amount and code (1) and Yes, I received KSh … (2)." },
      },
      {
        title: "If it is not there, report it",
        body: [
          "Press **I have not received it**, say what happened (1) if you want, and press **Report: I have not received it** (2). We tell the buyer and our team calls you.",
        ],
        figure: { kind: "shot", id: "f-pay-not-received", alt: "Money not received?: What happened? (1) and Report: I have not received it (2)." },
      },
    ],
    callouts: [
      { tone: "warning", text: "Never confirm before you see the money in your M-Pesa. Never share your M-Pesa PIN with anyone, including the buyer or our staff." },
      { tone: "note", text: "All payments are in **More** → **Payments**: what buyers say they sent and what you confirmed." },
    ],
    action: { label: "Open Payments", to: "/dashboard/farmer/payments" },
    related: ["farmer-payments", "ussd-payment", "money-not-arrived"],
    legacyIds: [`${F}#5-the-money-moment-check-and-confirm-payment`],
  },
  {
    id: "farmer-payments",
    audience: ["farmer", "lead_farmer"],
    category: "f-orders",
    title: "Payments and My sales",
    summary: "See every payment a buyer declared and what you sold this month.",
    keywords: ["payment history", "money", "sales", "income", "earnings", "this month", "malipo", "mauzo yangu"],
    points: [
      {
        title: "Where are my payments?",
        body: [
          "**More** → **Payments** lists every payment a buyer says they sent you, with the code, the date and its state (1): waiting for you to check, or confirmed by you. Press **Check payment** to answer one.",
        ],
        figure: { kind: "shot", id: "f-payments", alt: "Payments: a payment and its state (1)." },
      },
      {
        title: "How much did I sell?",
        body: [
          "**More** → **My sales** shows this month and last month (1), the last 6 months (switch **Money (KSh)** / **Kilograms** (2), or **Show as a table**) and sales **By variety**. It counts orders buyers have paid for.",
        ],
        figure: { kind: "shot", id: "f-sales", alt: "My sales: this month (1) and the Money (KSh) / Kilograms switch (2)." },
      },
    ],
    action: { label: "Open My sales", to: "/dashboard/farmer/sales" },
    related: ["confirm-payment", "ussd-payment"],
    legacyIds: [`${F}#10-my-sales-payments-inputs-and-advice`],
  },
  {
    id: "sell-produce",
    audience: ["farmer", "lead_farmer"],
    category: "f-selling",
    title: "Put produce up for sale",
    summary: "Fill the short sell form so buyers can order your sweet potatoes.",
    keywords: ["sell", "listing", "new listing", "post produce", "price", "harvest", "kuuza", "uza mazao"],
    hero: { kind: "illustration", name: "sweet-potatoes", alt: "" },
    steps: [
      {
        title: "Open the sell form",
        body: ["Open **Sell** and press **Sell produce** (1). A short form opens, one question per step."],
        figure: { kind: "shot", id: "f-sell", alt: "Sell: Sell produce (1) and My produce (2)." },
      },
      {
        title: "Say what you are selling",
        body: ["Choose the **Type of produce** (1) (for example *Fresh OFSP Roots*) and the variety (2). Press **Next** (3). Then type **How many kg?** — your best estimate; the centre weighs it."],
        figure: { kind: "shot", id: "f-sell-what", alt: "Sell form, first step: Type of produce (1), the varieties (2) and Next (3)." },
      },
      {
        title: "Choose the grade and your price",
        body: [
          "Choose a grade, or **Let the centre grade it** (1) if you are not sure. Type your **Price per kg (KSh)** (2). The form shows today's average price as a guide.",
        ],
        figure: { kind: "shot", id: "f-sell-grade", alt: "Sell form, grade and price: Let the centre grade it (1) and Price per kg (KSh) (2)." },
      },
      {
        title: "Give the harvest date",
        body: [
          "Choose **Harvested on** (1) (today or earlier). Fill **Ready from (optional)** (2) only if buyers can collect it later, for an advance order. Then check the **Collection centre** — yours is chosen for you.",
        ],
        figure: { kind: "shot", id: "f-sell-dates", alt: "Sell form, dates: Harvested on (1) and Ready from (optional) (2)." },
      },
      {
        title: "Add photos, check and send",
        body: [
          "Add up to 6 photos (**Take or choose a photo**) and a **Description (optional)**. Check the summary under **Check before you send** (1) and press **Put up for sale** (2).",
        ],
        figure: { kind: "shot", id: "f-sell-check", alt: "Sell form, check: the summary (1) and Put up for sale (2)." },
      },
    ],
    callouts: [
      { tone: "note", text: "Your lead farmer checks new produce before buyers see it. You get an SMS when it is approved, or returned with a reason." },
      { tone: "tip", text: "Clear photos and an honest grade get approved faster and sell better." },
    ],
    action: { label: "Sell produce", to: "/dashboard/farmer/sell/new" },
    related: ["my-produce", "ready-to-sell", "lead-check"],
    legacyIds: [`${F}#6-sell-produce`],
  },
  {
    id: "ready-to-sell",
    audience: ["farmer", "lead_farmer"],
    category: "f-selling",
    title: "Produce a centre received: say yes to sell",
    summary: "The centre weighed your produce; it goes on sale only when you agree the price.",
    keywords: ["ready to sell", "sell at", "centre received", "stock in", "confirm price", "delivered to centre", "change price", "keep at centre", "tayari kuuza"],
    hero: { kind: "illustration", name: "scale-weighing", alt: "" },
    intro: [
      "When a collection centre weighs and grades produce you delivered, it is not put on sale by itself. The app makes it ready to sell for you, with today's average price filled in, and asks you first.",
    ],
    steps: [
      {
        title: "Read the message",
        body: [
          "You get an SMS and a card on Home (1), for example *Your 50 kg Kabode is at Kangundo Aggregation Center. Sell at KSh 38.50 per kg?* It also shows what buyers paid recently.",
        ],
        figure: { kind: "shot", id: "f-ready-to-sell", alt: "Produce a centre received, on Home: the price asked (1), Yes, sell at KSh … (2) and Change price (3)." },
      },
      {
        title: "Say yes, or change the price",
        body: [
          "Press **Yes, sell at KSh …** (2) to sell at that price, or **Change price** (3) to type your own price first and press **Sell at KSh …**. When there are too few sales to suggest a price, press **Set your price**.",
        ],
      },
      {
        title: "Wait for your lead farmer",
        body: ["Your lead farmer checks it as usual. Then buyers can see and order it."],
      },
    ],
    callouts: [
      { tone: "note", text: "Until you say yes, the produce stays at the centre and buyers do not see it. Not ready to sell? Press **Keep it at the centre for now**; you can put it on sale later from **My produce**. You can also answer on USSD: **{{ussd}}** → **9. My produce**." },
    ],
    related: ["sell-produce", "my-produce", "ussd-my-produce"],
    legacyIds: [`${F}#produce-you-delivered-to-a-centre`],
  },
  {
    id: "my-produce",
    audience: ["farmer", "lead_farmer"],
    category: "f-selling",
    title: "Change, stop or fix your produce for sale",
    summary: "Change a price, fix a listing your lead farmer returned, stop selling or delete.",
    keywords: ["my produce", "edit listing", "change price", "returned", "fix listing", "stop selling", "delete", "withdraw", "mazao yangu"],
    points: [
      {
        title: "Where is my produce?",
        body: [
          "**Sell** → **My produce**. Use the search box (1) (**Search variety, batch or place**) and the filters (2) **All**, **For sale**, **Waiting for approval**, **At a centre**, **Not for sale** and **Sold**. Each listing (3) has its buttons.",
        ],
        figure: { kind: "shot", id: "f-my-produce", alt: "My produce: the search box (1), the filters (2) and a listing (3)." },
      },
      {
        title: "How do I change the price?",
        body: ["Press **Change details** on the listing, change the price and press **Save changes**. Your lead farmer checks a new price before buyers see it."],
      },
      {
        title: "My lead farmer returned it. What now?",
        body: [
          "The card shows **Lead farmer says: …** (1). Press **Change price and send again** (2), fix what was asked and press **Save and send again**.",
        ],
        figure: { kind: "shot", id: "f-returned", alt: "A returned listing: Lead farmer says (1) and Change price and send again (2)." },
      },
      {
        title: "How do I stop selling it?",
        body: ["Press **Stop selling**. Buyers no longer see it; you can **Put back on sale** later. Not possible while it has an open order."],
      },
      {
        title: "Can I delete it?",
        body: ["Press **Delete** to remove it for good. Only for produce that never had an order; otherwise stop selling it."],
      },
    ],
    action: { label: "Open Sell", to: "/dashboard/farmer/sell" },
    related: ["sell-produce", "ready-to-sell"],
    legacyIds: [`${F}#7-manage-your-produce-for-sale`],
  },
  {
    id: "book-pickup",
    audience: ["farmer", "lead_farmer"],
    category: "f-pickups",
    title: "Book a pickup",
    summary: "Book space on a truck that takes your produce to the collection centre.",
    keywords: ["pickup", "truck", "transport", "collection", "book truck", "lorry", "uchukuzi", "gari"],
    hero: { kind: "illustration", name: "truck-pickup", alt: "" },
    steps: [
      {
        title: "Open Pickups",
        body: [
          "Open **Pickups** (lead farmers: **More** → **Pickups**). Under **Book a pickup** you see trucks you can book: day and time, route, centre, the transport price and space left.",
        ],
        figure: { kind: "shot", id: "f-pickups", alt: "Pickups: My pickups (1) and Book this pickup (2)." },
      },
      {
        title: "Choose a truck",
        body: ["Press **Book this pickup** (2) on the trip that suits you."],
      },
      {
        title: "Say how much and where",
        body: [
          "Type **How many kg?** (1) and **Where should the truck pick it up?** (2) (village and a landmark). Check the **Phone number for the driver** and choose the variety if you know it.",
        ],
        figure: { kind: "shot", id: "f-pickup-book", alt: "Book a pickup: How many kg? (1), Where should the truck pick it up? (2) and Book pickup (3)." },
      },
      {
        title: "Book it",
        body: ["Press **Book pickup** (3). You get an SMS before the truck comes, and the booking is under **My pickups**."],
      },
    ],
    callouts: [
      { tone: "note", text: "Can't make it? Press **Cancel pickup** on the booking, then **Yes, cancel pickup**. If the transporter changes or cancels the trip, you get an SMS." },
    ],
    action: { label: "Open Pickups", to: "/dashboard/farmer/pickup-schedules" },
    related: ["pickup-collected", "ussd-pickups"],
    legacyIds: [`${F}#8-book-a-pickup-and-get-a-receipt`, `${F}#book-a-pickup`],
  },
  {
    id: "pickup-collected",
    audience: ["farmer", "lead_farmer"],
    category: "f-pickups",
    title: "The truck took my produce: confirm and get a receipt",
    summary: "Say your produce was collected and save the pickup receipt with its QR code.",
    keywords: ["collected", "receipt", "qr code", "batch", "my produce was collected", "proof", "risiti"],
    steps: [
      {
        title: "Press My produce was collected",
        body: ["On the pickup day, open **Pickups** and press **My produce was collected** on your booking. The driver can also confirm it for you."],
      },
      {
        title: "Choose the variety and grade",
        body: [
          "Choose the variety (1). The grade is optional (2): leave **Not sure — the centre will grade it**, or choose your best guess. The centre checks the grade when it arrives.",
        ],
        figure: { kind: "shot", id: "f-pickup-collected", alt: "Your produce was collected?: the variety (1), the grade (optional) (2) and Yes, it was collected (3)." },
      },
      {
        title: "Confirm",
        body: ["Press **Yes, it was collected** (3). Your receipt is ready."],
      },
      {
        title: "Keep the receipt",
        body: [
          "Press **Receipt** on the pickup. It shows the receipt number, the batch (1), date, kilograms, variety, grade, where it came from, the centre and whether the centre checked it in. The QR code (2) lets anyone see where the produce came from. Press **Save receipt as a picture**.",
        ],
        figure: { kind: "shot", id: "f-pickup-receipt", alt: "Pickup receipt: the batch (1) and the QR code (2)." },
      },
    ],
    action: { label: "Open Pickups", to: "/dashboard/farmer/pickup-schedules" },
    related: ["book-pickup", "ready-to-sell"],
    legacyIds: [`${F}#when-the-truck-has-taken-your-produce`, `${F}#the-pickup-receipt`],
  },
  {
    id: "buyer-requests-farmer",
    audience: ["farmer", "lead_farmer"],
    category: "f-buyers",
    title: "Buyers looking for produce: send your price",
    summary: "Answer a buyer's request, simple or with documents, with your kg and price.",
    keywords: ["buyer request", "request", "tender", "quote", "rfq", "documents", "send price", "offer", "has documents", "maombi ya wanunuzi"],
    hero: { kind: "illustration", name: "buyer-request", alt: "" },
    intro: [
      "Buyers post what they need. Some requests are simple; larger ones work like a small tender, with documents (a specification or terms) and a closing date. Both kinds are in one list, and you get an SMS when a buyer asks for what you grow.",
    ],
    steps: [
      {
        title: "Open the list",
        body: [
          "Open **Sell** and look at **Buyers looking for produce** (Home shows how many). Each request (1) shows the buyer, variety, kg, grade, price, date and place. Requests with documents carry the tag **Has documents**.",
        ],
        figure: { kind: "shot", id: "f-requests", alt: "Buyers looking for produce: a request (1) and Send your price (2)." },
      },
      {
        title: "Read the documents first",
        body: ["For a request with documents, open it and read the buyer's documents (2) (press each one to download it). Note the closing date (1)."],
        figure: { kind: "shot", id: "f-rfq", alt: "A request with documents: the closing date (1) and the buyer's documents (2)." },
      },
      {
        title: "Send your price",
        body: [
          "Press **Send your price**. Type your price per kg (1) and how many kg (2) you can supply. You can add when it will be ready, a note, and for a request with documents your own document (for example a quality certificate). Press **Send price** (3).",
        ],
        figure: { kind: "shot", id: "f-request-price", alt: "Send your price: your price per kg (1), how many kg (2) and Send price (3)." },
      },
      {
        title: "Wait for the buyer",
        body: [
          "While the request is open you can **Change my price** or **Withdraw my price**. If the buyer chooses you, an order is made for you to accept. If not, you are told the buyer chose another farmer.",
        ],
      },
    ],
    callouts: [
      { tone: "warning", text: "For a request with documents, send your price before the closing date. Late prices cannot be sent." },
      { tone: "note", text: "Some requests repeat every week, every 2 weeks or every month. Each time one opens again, you get a message." },
    ],
    action: { label: "Open Sell", to: "/dashboard/farmer/sell" },
    related: ["price-offers-farmer", "ussd-prices-requests"],
    legacyIds: [`${F}#9-answer-buyers-buyer-requests-and-price-offers`, `${F}#91-buyers-looking-for-produce`],
  },
  {
    id: "price-offers-farmer",
    audience: ["farmer", "lead_farmer"],
    category: "f-buyers",
    title: "A buyer offers a price",
    summary: "Accept, offer another price, or decline a buyer's offer on your produce.",
    keywords: ["price offer", "negotiation", "counter offer", "bargain", "offer another price", "ofa ya bei", "kujadiliana"],
    hero: { kind: "illustration", name: "price-offer", alt: "" },
    steps: [
      {
        title: "Open the offer",
        body: [
          "You see it on Home (**… offers a price**, **Answer the offer**) and in **More** → **Price offers**. It shows the buyer's price and kg (1), your listed price and **Answer by …**.",
        ],
        figure: { kind: "shot", id: "f-offer", alt: "A price offer: the buyer's price (1), Accept (2), Offer another price (3) and Decline (4)." },
      },
      {
        title: "Accept it",
        body: ["Press **Accept KSh …** (2), then **Yes, accept**. An order is made and the buyer pays you."],
      },
      {
        title: "Or offer your own price",
        body: ["Press **Offer another price** (3), type **Your price per kg (KSh)** and **How many kg?**, and press **Send my price**. The buyer can accept, answer or decline."],
      },
      {
        title: "Or decline",
        body: ["Press **Decline** (4), then **Yes, decline**. Your produce stays for sale at your price."],
      },
    ],
    callouts: [{ tone: "note", text: "Offers expire. Answer before the time shown, or the offer closes by itself." }],
    action: { label: "Open Price offers", to: "/dashboard/farmer/negotiations" },
    related: ["buyer-requests-farmer", "confirm-payment"],
    legacyIds: [`${F}#92-price-offers`],
  },
  {
    id: "buy-inputs",
    audience: ["farmer", "lead_farmer"],
    category: "f-more",
    title: "Buy vines and inputs",
    summary: "Order vines, fertiliser or tools from sellers near you, and pay when you collect.",
    keywords: ["vines", "inputs", "fertiliser", "seed", "tools", "order inputs", "pembejeo", "mbegu", "mbolea"],
    hero: { kind: "illustration", name: "input-shop", alt: "" },
    steps: [
      {
        title: "Open Buy vines and inputs",
        body: ["Open **More** → **Buy vines and inputs**. Each product (1) shows the seller, price, place and how many are available."],
        figure: { kind: "shot", id: "f-inputs", alt: "Buy vines and inputs: a product (1) and Order (2)." },
      },
      {
        title: "Press Order",
        body: ["Press **Order** (2) on the product you want."],
      },
      {
        title: "Say how many and how you get it",
        body: [
          "Type how many (1). Under **How will you get it?** (2) choose **I will collect it from the seller** or **Deliver it to me**. Press **Send order** (3).",
        ],
        figure: { kind: "shot", id: "f-input-order", alt: "Order an input: how many (1), How will you get it? (2) and Send order (3)." },
      },
      {
        title: "Collect and pay the seller",
        body: ["The seller confirms and tells you when it is ready. Pay the seller when you collect, or as you agree. Your orders are under **My input orders**."],
      },
    ],
    action: { label: "Open Buy vines and inputs", to: "/dashboard/farmer/inputs" },
    related: ["farmer-advice", "ussd-inputs-advice"],
  },
  {
    id: "farmer-advice",
    audience: ["farmer", "lead_farmer"],
    category: "f-more",
    title: "Advice and how to sort your roots",
    summary: "Read advice from your extension officer and how to sort roots for a better grade.",
    keywords: ["advice", "advisory", "extension", "officer", "sorting", "grades", "quality", "ushauri", "kupanga"],
    points: [
      {
        title: "Where is the advice?",
        body: [
          "**More** → **Advice** lists advice from extension officers for your area (1), newest first. The same advice comes by SMS and on USSD (**7. Farming advice**).",
        ],
        figure: { kind: "shot", id: "f-advice", alt: "Advice: a message from your officer (1)." },
      },
      {
        title: "How do I sort my roots?",
        body: [
          "**How to sort your roots** on the same screen: remove cut, bruised, rotten or insect-damaged roots, keep very small ones for home, brush off soil (do not wash), keep them in the shade and deliver within 2 days.",
        ],
      },
      {
        title: "What are the grades?",
        body: ["**The grades**: grade A has no damage, even size and is clean; grade B has small marks; grade C has some damage or small roots, for processing."],
      },
    ],
    action: { label: "Open Advice", to: "/dashboard/farmer/advice" },
    related: ["sell-produce", "buy-inputs"],
  },
  {
    id: "money-not-arrived",
    audience: ["farmer", "lead_farmer"],
    category: "problems",
    title: "Farmer: when something goes wrong",
    summary: "Money not arrived, a returned listing, cannot sell, a problem after collection.",
    keywords: ["problem", "dispute", "not paid", "money not arrived", "cannot sell", "help", "tatizo"],
    points: [
      {
        title: "The buyer says they paid but the money is not there",
        body: [
          "Do not confirm. Press **I have not received it** (2) and **Report: I have not received it**. The order shows *Problem reported — we will call you*, and our team calls you and the buyer.",
        ],
        figure: { kind: "shot", id: "f-home-paid", alt: "On Home: Yes, I received KSh … (1) and I have not received it (2)." },
      },
      {
        title: "The buyer reported a problem after collection",
        body: ["For example less weight. The order stays open and our team calls you."],
      },
      {
        title: "It says “Add your county in Profile before you sell.”",
        body: ["Open **Profile and language** → **Where you are** and add your county."],
      },
      {
        title: "My listing was returned",
        body: ["Read **Lead farmer says: …** on the card, fix it and press **Save and send again**."],
      },
      {
        title: "Wrong USSD PIN",
        body: ["After 3 wrong PINs, USSD is locked for 30 minutes (longer if it happens again). Wait, or call OFSP support. The web app keeps working with your password."],
      },
    ],
    related: ["confirm-payment", "my-produce", "no-network"],
  },
];
