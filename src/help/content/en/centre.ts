import type { HelpGuide } from "../../types.ts";

const A = "USER_GUIDE_AGGREGATION_MANAGER";
const AUD: HelpGuide["audience"] = ["centre"];

/** Collection (aggregation) centre manager guides. */
export const centre: HelpGuide[] = [
  {
    id: "centre-today",
    audience: AUD,
    category: "c-receiving",
    title: "Today at your centre",
    summary: "What Today shows: in and out, stock age, alerts and your work queues.",
    keywords: ["today", "dashboard", "alerts", "in today", "out today", "work queue", "centre home", "leo"],
    intro: [
      "Your account is created by the office and linked to your centre. You land on **Today**. If you see **No centre linked to your account**, ask the office to link you.",
    ],
    points: [
      {
        title: "What is on Today?",
        body: [
          "Your work comes first (1): **Deliveries to weigh**, farm pickups to receive, orders to quality check and orders to prepare. Each job has its button (2). Below your work, a summary shows **In today**, **Out today** and the stock in now against your space; press it to open **Stock**, where the age bands are: *Fresh* (under 5 days), *Ageing* (5 to 7 days), *Critical* (over 7 days).",
        ],
        figure: { kind: "shot", id: "c-today", alt: "Today: your work (1) and the button on a job (2)." },
      },
      {
        title: "What are the alerts?",
        body: ["Low stock, batches older than 7 days and a store that is almost full. You also get them by SMS."],
      },
      {
        title: "Where is everything else?",
        body: [
          "Bottom buttons: **Today**, **Stock in**, **Orders**, **Stock**. **More** holds **Receive from ward**, **Stock out**, **Match orders to stock**, **Reports**, **Farmers**, **Profile and language**, help and sign out.",
        ],
      },
    ],
    action: { label: "Open Today", to: "/dashboard/aggregation/today" },
    related: ["centre-weigh", "centre-release"],
    legacyIds: [`${A}#3-today`, `${A}#1-sign-in-and-first-steps`, `${A}#2-where-things-are`],
  },
  {
    id: "centre-weigh",
    audience: AUD,
    category: "c-receiving",
    title: "Weigh a booked delivery",
    summary: "Weigh and grade produce a truck or farmer brought from a booked pickup.",
    keywords: ["stock in", "weigh", "delivery", "confirm weight", "turn away", "reject delivery", "scale", "pima"],
    hero: { kind: "illustration", name: "scale-weighing", alt: "" },
    steps: [
      {
        title: "Find the delivery",
        body: [
          "Booked deliveries appear under **Deliveries to weigh** (2) on **Today** and **Stock in**: the farmer, variety, what the farmer says (kg and grade), when it arrived, notes and photos from the pickup, and the batch code.",
        ],
        figure: { kind: "shot", id: "c-stock-in", alt: "Stock in: Record a delivery (1) and Deliveries to weigh (2)." },
      },
      {
        title: "Weigh it",
        body: ["Put the produce on the scale and type the **Weight on the scale (kg)**."],
      },
      {
        title: "Grade it",
        body: ["Choose the grade, or use **Grade with the checklist**. Add a note if needed (for example *short weight, mixed grades*)."],
      },
      {
        title: "Confirm",
        body: [
          "Press **Confirm weight**. The produce is in stock but not on sale yet: the farmer is asked to confirm the price first (an SMS and a card on their Home). After the farmer says yes and the lead farmer checks it, buyers can see it.",
        ],
      },
    ],
    callouts: [
      { tone: "note", text: "To refuse a delivery, press **Turn away**, choose or write a reason (for example **Rotten or spoiled**) and confirm. The farmer gets an SMS." },
    ],
    action: { label: "Open Stock in", to: "/dashboard/aggregation/stock-in" },
    related: ["centre-checklist", "centre-receipts", "ready-to-sell"],
    legacyIds: [`${A}#4-weigh-a-delivery-that-was-booked`],
  },
  {
    id: "centre-walkin",
    audience: AUD,
    category: "c-receiving",
    title: "Record a walk-in delivery",
    summary: "Record produce brought to the centre without a booking, and give the batch code.",
    keywords: ["walk-in", "record a delivery", "new delivery", "no booking", "batch code", "stock in"],
    steps: [
      {
        title: "Open the form",
        body: ["Open **Stock in** and press **Record a delivery**."],
      },
      {
        title: "Choose the farmer",
        body: ["**Farmer (Optional)** (1): search by name or phone and choose the farmer, or leave it empty if you do not know."],
        figure: { kind: "shot", id: "c-walkin", alt: "Record a delivery: Farmer (Optional) (1), Variety (2) and Weight on the scale (kg) (3)." },
      },
      {
        title: "Weigh and grade",
        body: ["Choose the **Variety** (2), type the **Weight on the scale (kg)** (3) and choose a grade, **Not graded yet**, or **Grade with the checklist**."],
      },
      {
        title: "Add links and photos if you need",
        body: ["You can link it to an order on its way or add it to an existing batch, and add up to 6 photos and notes."],
      },
      {
        title: "Save and write the batch code",
        body: [
          "Press **Save delivery**. The screen shows **Delivery saved** and the short batch code (1): write it on the bags. Press **Show receipt** (2) for the receipt. If you chose a farmer, they are asked to confirm the price before it goes on sale.",
        ],
        figure: { kind: "shot", id: "c-walkin-saved", alt: "Delivery saved: the batch code (1) and Show receipt (2)." },
      },
    ],
    action: { label: "Open Stock in", to: "/dashboard/aggregation/stock-in" },
    related: ["centre-receipts", "centre-checklist"],
    legacyIds: [`${A}#5-record-a-walk-in-delivery`],
  },
  {
    id: "centre-checklist",
    audience: AUD,
    category: "c-receiving",
    title: "Grade with the checklist",
    summary: "Let the checklist suggest a grade from size, colour, condition and freshness.",
    keywords: ["grade", "grading", "checklist", "quality", "colour", "suggested grade", "daraja"],
    steps: [
      {
        title: "Open the checklist",
        body: ["In a weighing or delivery form, press **Grade with the checklist**."],
      },
      {
        title: "Fill what you can",
        body: [
          "Fill the checks (1): **Root size**, **Colour of the flesh (1–10)** (cut one root: 1 is pale, 10 is deep orange), **Condition**, **Freshness** or **Days since harvest**.",
        ],
        figure: { kind: "shot", id: "c-checklist", alt: "Grade with the checklist: the checks (1) and Use Grade … (2)." },
      },
      {
        title: "Read the suggestion",
        body: ["The box shows the suggested grade and how much the checks agree. If they disagree, look again."],
      },
      {
        title: "Use it or choose yourself",
        body: ["Press **Use Grade …** (2), or choose another grade yourself. The checklist is a help, not a rule."],
      },
    ],
    related: ["centre-weigh", "centre-walkin"],
    legacyIds: [`${A}#6-grade-with-the-checklist`],
  },
  {
    id: "centre-receipts",
    audience: AUD,
    category: "c-receiving",
    title: "Receipts, batch codes and bag labels",
    summary: "Every stock movement has a receipt with a short batch code and a QR code.",
    keywords: ["receipt", "batch code", "qr", "print", "pdf", "label", "bags", "risiti"],
    hero: { kind: "illustration", name: "batch-bags", alt: "" },
    points: [
      {
        title: "Which receipts are there?",
        body: ["Produce received, received from a ward centre, dispatch notes and pickups received. Press **Receipt** on a recent entry, or **Show receipt** after saving."],
      },
      {
        title: "What is on a receipt?",
        body: [
          "The centre, receipt number, date, farmer, variety, grade, quantity, notes, who recorded it, the batch code and a QR code. Anyone can scan the QR code to see where the produce came from. Use **Save picture**, **Save PDF** or **Print**, and **Print bag label** for a label to stick on the bags.",
        ],
        figure: { kind: "illustration", name: "receipt-qr", alt: "A receipt with a QR code being scanned by a phone." },
      },
      {
        title: "Why are batch codes short?",
        body: ["New batch codes look like *KNG-0212-07* (centre, day and month, number), so you can write them on the bags by hand. Old long codes still work everywhere."],
      },
    ],
    related: ["centre-walkin", "centre-stock"],
    legacyIds: [`${A}#7-receipts-and-batch-codes`],
  },
  {
    id: "centre-release",
    audience: AUD,
    category: "c-orders",
    title: "Prepare an order and hand it to the buyer",
    summary: "Prepare a paid order, tell the buyer to come, and hand it over from a batch with the pickup code.",
    keywords: ["release", "prepare", "dispatch", "order", "ready for collection", "start preparing", "batch", "hand over", "toa"],
    intro: ["An order reaches your centre once the farmer has confirmed the buyer's payment."],
    steps: [
      {
        title: "Open the order",
        body: ["Open **Orders**. Use the filters (1) and search, and press **Open order** (2)."],
        figure: { kind: "shot", id: "c-orders", alt: "Orders: the filters (1) and Open order (2)." },
      },
      {
        title: "Prepare it",
        body: [
          "The order page shows the steps (1), the produce, grade and quantity, the payment, how it is collected, the batch and the buyer and farmer with **Call** buttons. Press the next action (2): **Start preparing**.",
        ],
        figure: { kind: "shot", id: "c-order", alt: "An order at the centre: the steps (1) and the next action (2)." },
      },
      {
        title: "Tell the buyer to come",
        body: ["When it is packed, press **Ready: tell the buyer to come**. The buyer gets an SMS that the order is ready and brings the pickup code."],
      },
      {
        title: "Choose the batch and quantity",
        body: [
          "When the buyer comes, press **Hand over to buyer**. Under **Take it from batch** (1), stock set aside for the order comes first, then the right grade, oldest first; a warning shows if the grade differs. Under **Quantity to release** (2) you can hand over part now and the rest later.",
        ],
        figure: { kind: "shot", id: "c-release", alt: "Hand-over sheet: Take it from batch (1), Quantity to release (2) and Hand over … kg (3)." },
      },
      {
        title: "Check the code and hand over",
        body: [
          "Type the **Buyer's pickup code** (or choose **The buyer has no code**; see the next guide), add photos of the load if you want, and press **Hand over … kg** (3). The stock is updated and the dispatch note opens.",
        ],
      },
    ],
    callouts: [{ tone: "warning", text: "Check with the buyer before releasing a different grade from the one ordered." }],
    action: { label: "Open Orders", to: "/dashboard/aggregation/order-processing" },
    related: ["centre-handover", "centre-transporter", "centre-matching"],
    legacyIds: [`${A}#8-prepare-and-release-an-order-buyer-collects`],
  },
  {
    id: "centre-handover",
    audience: AUD,
    category: "c-orders",
    title: "Hand over to the buyer with the pickup code",
    summary: "Check the buyer's 6-digit pickup code before you hand over, or record who collects.",
    keywords: ["pickup code", "hand over", "collected", "buyer collects", "collector", "id number", "no code", "kukabidhi"],
    hero: { kind: "illustration", name: "pickup-code", alt: "" },
    steps: [
      {
        title: "Open the order when the buyer comes",
        body: ["The hand-over sheet asks for the code when you hand over from a batch (previous guide). For an order already released, for example in parts, open it and press **Hand over to buyer**."],
      },
      {
        title: "Ask for the pickup code",
        body: [
          "Ask for the **Buyer's pickup code** (1): 6 digits on their order page or in their SMS. Type it. It is checked against the order; a wrong code is refused.",
        ],
        figure: { kind: "shot", id: "c-collect", alt: "Hand over a released order: Buyer's pickup code (1) and Mark as collected (2)." },
      },
      {
        title: "No code? Record who collects",
        body: [
          "If the person cannot give the code (for example someone collects for the buyer), choose **The buyer has no code**. Check their ID and write their name as on the ID, their phone number, their **ID number** and why there is no code. The buyer gets an SMS saying who collected.",
        ],
      },
      {
        title: "Record the hand-over",
        body: ["Press **Mark as collected** (2). The order shows it was handed over."],
      },
    ],
    callouts: [{ tone: "warning", text: "Hand over only with the right code, or with the collector's ID details written down. Never hand over to someone you cannot identify." }],
    related: ["centre-release", "buyer-collect"],
    legacyIds: [],
  },
  {
    id: "centre-transporter",
    audience: AUD,
    category: "c-orders",
    title: "Hand an order to a transporter",
    summary: "For Deliver to me orders: open a transport job and release to the driver.",
    keywords: ["transporter", "driver", "delivery", "ready for the driver", "hand over to the driver", "dereva"],
    steps: [
      {
        title: "Prepare the order",
        body: ["Open the order and press **Start preparing**, then **Ready for the driver**. A transport job is opened for transporters."],
      },
      {
        title: "Release to the driver",
        body: ["When the driver arrives, press **Hand over to the driver**. Choose the batch and quantity, fill **Vehicle and driver** and release."],
      },
      {
        title: "Let the transporter take over",
        body: ["The order shows it is waiting for the transporter to pick it up. The transporter updates the job until delivery."],
      },
    ],
    related: ["centre-release", "transport-job"],
    legacyIds: [`${A}#9-hand-over-an-order-to-a-transporter`],
  },
  {
    id: "centre-farm-pickup",
    audience: AUD,
    category: "c-orders",
    title: "Farm-pickup orders: receive and quality check",
    summary: "Receive produce that came from the farm for an order, and approve or reject it.",
    keywords: ["farm pickup", "receive at centre", "quality check", "approve", "reject", "ukaguzi"],
    steps: [
      {
        title: "Find the order",
        body: ["These orders appear under farm pickups to receive on **Today** and in the order filters."],
      },
      {
        title: "Receive it",
        body: ["When the produce arrives, open the order and press **Receive at centre**. Weigh it, note what you see, and grade it now or choose **Not graded yet**."],
      },
      {
        title: "Do the quality check",
        body: [
          "Press **Quality check**. Choose **Approve – good to send** or **Reject – not good enough** (with a reason) and save. A rejected order is reported to the buyer and farmer, and the office contacts them.",
        ],
      },
      {
        title: "Hand it over",
        body: ["An approved order is then released and handed over like any other order."],
      },
    ],
    related: ["centre-release", "centre-handover"],
    legacyIds: [`${A}#10-farm-pickup-orders-receive-and-quality-check`],
  },
  {
    id: "centre-matching",
    audience: AUD,
    category: "c-orders",
    title: "Set stock aside for an order",
    summary: "Hold specific batches for an order so no other order takes them.",
    keywords: ["match orders", "reserve", "set aside", "hold stock", "reservation", "put back"],
    steps: [
      {
        title: "Open Match orders to stock",
        body: ["Open **More** → **Match orders to stock**. The totals (1) show open orders, still needed, set aside and free stock. Each order shows what is set aside, whether it is short and how many batches fit."],
        figure: { kind: "shot", id: "c-matching", alt: "Match orders to stock: the totals (1) and Set aside stock (2)." },
      },
      {
        title: "Choose the batches",
        body: ["Press **Set aside stock** (2) on an order and type the kg to set aside from each batch. Batches with a different grade are marked."],
      },
      {
        title: "Choose how long and save",
        body: ["Choose how long to hold it (3, 7 or 14 days) and save. Stock set aside is used first when you release, and other orders cannot take it."],
      },
    ],
    callouts: [{ tone: "note", text: "Use **Change what is set aside** or **Put back** to free it." }],
    action: { label: "Open Match orders to stock", to: "/dashboard/aggregation/buyer-matching" },
    related: ["centre-release", "centre-stock"],
    legacyIds: [`${A}#11-match-orders-to-stock-set-stock-aside`],
  },
  {
    id: "centre-stock",
    audience: AUD,
    category: "c-stock",
    title: "Stock: age, batch details and losses",
    summary: "See what is in store by age, record storage conditions and losses.",
    keywords: ["stock", "inventory", "age", "fresh", "ageing", "critical", "loss", "spoiled", "storage", "temperature", "hasara"],
    hero: { kind: "illustration", name: "stock-age", alt: "" },
    points: [
      {
        title: "What does Stock show?",
        body: [
          "The total in stock, space left, kg per variety and the age bands (1) *Fresh* (under 5 days), *Ageing* (5 to 7 days) and *Critical* (over 7 days); press a band to filter. Below: **Search** (2) by batch code, farmer or variety, grade filters, the batches (3) and **Download CSV**.",
        ],
        figure: { kind: "shot", id: "c-stock", alt: "Stock: the age bands (1), Search (2) and a batch (3)." },
      },
      {
        title: "How do I see one batch?",
        body: [
          "Press **Details**: in stock, free, in since, farmer, centre, **Storage** (where it is, temperature, humidity; press **Edit** to record them), what is set aside for orders, and the movements of the batch with their receipts.",
        ],
      },
      {
        title: "How do I record a loss?",
        body: [
          "Press **Record loss**, type **How many kg were lost?** (1), choose **What happened?** (2) (spoiled, damaged, too old, other), add notes and press **Record loss** (3). Stock set aside for orders cannot be recorded as lost: put it back first.",
        ],
        figure: { kind: "shot", id: "c-loss", alt: "Record loss: How many kg were lost? (1), What happened? (2) and Record loss (3)." },
      },
    ],
    callouts: [{ tone: "tip", text: "Sell or move *Critical* stock first." }],
    action: { label: "Open Stock", to: "/dashboard/aggregation/inventory" },
    related: ["centre-stock-out", "centre-matching"],
    legacyIds: [`${A}#12-stock-age-bands-batch-details-and-losses`],
  },
  {
    id: "centre-stock-out",
    audience: AUD,
    category: "c-stock",
    title: "Local sales and sending to the main centre",
    summary: "Record produce leaving without an order: a local sale, or a ward load to the main centre.",
    keywords: ["stock out", "local sale", "sell at centre", "transfer", "main centre", "ward centre", "send"],
    hero: { kind: "illustration", name: "ward-transfer", alt: "" },
    steps: [
      {
        title: "Open Stock out",
        body: ["Open **More** → **Stock out**. It lists orders ready to release, and stock leaving without an order."],
        figure: { kind: "shot", id: "c-stock-out", alt: "Stock out at a main centre: Record a local sale (1)." },
      },
      {
        title: "Record a local sale",
        body: [
          "Press **Record a local sale** (1). Choose the batch, type **How many kg?**, and if you want the buyer's name and phone, price per kg, vehicle, photos and notes. Record it; a receipt opens.",
        ],
      },
      {
        title: "Ward centres: send to the main centre",
        body: [
          "Ward centres have **Send to the main centre** on this screen. Press it, choose the batch, type the kg, add the vehicle and driver and notes, and send. The main centre sees the load on the way and receives it when it arrives.",
        ],
      },
    ],
    action: { label: "Open Stock out", to: "/dashboard/aggregation/stock-out" },
    related: ["centre-receive-ward", "centre-stock"],
    legacyIds: [`${A}#13-stock-out-local-sales-and-sending-to-the-main-centre`],
  },
  {
    id: "centre-receive-ward",
    audience: AUD,
    category: "c-stock",
    title: "Receive a load from a ward centre",
    summary: "Main centres: receive loads from their ward centres with a second quality check.",
    keywords: ["receive from ward", "ward centre", "transfer", "second quality check", "load", "pokea"],
    steps: [
      {
        title: "Open Receive from ward",
        body: ["Open **More** → **Receive from ward**. **On the way to you** (1) lists loads your ward centres sent, with the ward centre, produce, time sent, batch and kg."],
        figure: { kind: "shot", id: "c-receive-ward", alt: "Receive from ward: On the way to you (1) and Receive … kg (2)." },
      },
      {
        title: "Weigh it on arrival",
        body: ["Press **Receive … kg** (2). Type the **Weight on arrival (kg)** (at most what was sent)."],
      },
      {
        title: "Grade it again",
        body: ["Choose the **Grade on arrival**: this is the second quality check. Choose **Not graded yet** to check it later; it then waits with **Grade now**."],
      },
      {
        title: "Save",
        body: ["Add photos and notes and receive it. A receipt opens."],
      },
    ],
    callouts: [
      { tone: "note", text: "Ward centres see *Only main centres receive from ward centres*. If a ward centre did not record a load, use **Receive a load they did not record**." },
    ],
    action: { label: "Open Receive from ward", to: "/dashboard/aggregation/receive-ward" },
    related: ["centre-stock-out"],
    legacyIds: [`${A}#14-receive-from-ward`],
  },
  {
    id: "centre-reports",
    audience: AUD,
    category: "c-stock",
    title: "Reports and farmers",
    summary: "Stock, orders, farmer and transfer reports, and your farmers list.",
    keywords: ["reports", "csv", "pdf", "print", "farmers", "deliveries", "period", "ripoti"],
    hero: { kind: "illustration", name: "reports-chart", alt: "" },
    points: [
      {
        title: "How do I make a report?",
        body: [
          "**More** → **Reports**: choose the period (1) (last 7, 30 or 90 days, or your own dates) and a tab (2): **Stock**, **Orders**, **Farmers** or **Transfers and losses**. Each has **Download CSV** (3), **Save PDF** and **Print**.",
        ],
        figure: { kind: "shot", id: "c-reports", alt: "Reports: the period (1), the tabs (2) and Download CSV (3)." },
      },
      {
        title: "Where are my farmers?",
        body: [
          "**More** → **Farmers**: farmers linked to your centre with totals (1) (delivered in 30 days, not delivered in 30 days, stock at the centre), **Find a farmer** (2), **Download CSV** and **Call**. Press **Details** for a farmer's deliveries and orders.",
        ],
        figure: { kind: "shot", id: "c-farmers", alt: "Farmers: the totals (1) and Find a farmer (2)." },
      },
    ],
    action: { label: "Open Reports", to: "/dashboard/aggregation/reports" },
    related: ["centre-stock"],
    legacyIds: [`${A}#15-reports-and-farmers`],
  },
  {
    id: "centre-trouble",
    audience: AUD,
    category: "problems",
    title: "Centre: when something goes wrong",
    summary: "Save errors, unpaid orders, wrong pickup codes, grade warnings and disputes.",
    keywords: ["problem", "error", "could not save", "not paid", "code does not match", "dispute", "tatizo"],
    points: [
      {
        title: "No network",
        body: ["Nothing is saved until you are back online. Do not record the same delivery twice: when the network returns, check **Received recently** first."],
      },
      {
        title: "“This order is not paid and confirmed yet.”",
        body: ["You can prepare an order only after the farmer confirms the buyer's payment."],
      },
      {
        title: "The pickup code does not match",
        body: ["Ask the buyer to check the code on their order page or SMS. If they still cannot give it, record the collector's ID details; the buyer is told by SMS."],
      },
      {
        title: "Stock is set aside and cannot be recorded as lost",
        body: ["Put the stock back first (**Match orders to stock** → **Put back**)."],
      },
      {
        title: "A dispute after release",
        body: ["If the buyer reports a problem, the order shows it and the office contacts the buyer and farmer. Keep your receipts and photos."],
      },
    ],
    related: ["centre-release", "centre-handover", "no-network"],
    legacyIds: [`${A}#17-if-something-goes-wrong`],
  },
];
