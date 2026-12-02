import type { HelpGuide } from "../../types.ts";

const U = "USER_GUIDE_FARMER_USSD";
const AUD: HelpGuide["audience"] = ["public", "farmer", "lead_farmer"];

/** Feature-phone guides: USSD *789*3030#. The screens are the backend's real USSD texts. */
export const ussd: HelpGuide[] = [
  {
    id: "ussd-start",
    audience: AUD,
    category: "ussd",
    title: "Start USSD and your PIN",
    summary: "Dial *789*3030# from your registered phone, create a PIN, and use it every time.",
    keywords: ["ussd", "use ussd", "ussd code", "feature phone", "kabambe", "no smartphone", "no internet", "dial", "pin", "*789*3030#", "simu ya kawaida"],
    hero: { kind: "illustration", name: "hero-ussd", alt: "" },
    intro: [
      "About half of our farmers use a simple phone. USSD does the main farmer jobs on any phone, without internet: answer orders, confirm payments, book pickups, check prices, answer buyers, buy vines, read advice and sell your produce. It uses the same words as the app and your SMS.",
    ],
    steps: [
      {
        title: "Dial *789*3030#",
        body: ["Dial **{{ussd}}** from the phone number registered on your account. The first time, you are asked to create a 4-digit PIN."],
        figure: { kind: "ussd", screen: "pinSetup", alt: "USSD: Welcome to OFSP Marketplace. Create a 4-digit PIN to protect your account. Enter new PIN." },
      },
      {
        title: "Create your PIN",
        body: [
          "Type 4 digits and press **Send**, then type the same PIN again. The screen says *PIN saved.* and shows the main menu.",
          "Choose a PIN that is hard to guess. These are refused: the same digit four times (1111), digits in a row (1234, 9876), repeating pairs (1212), very common PINs and the last 4 digits of your phone number.",
        ],
      },
      {
        title: "Enter your PIN every time after",
        body: ["Each time you dial, type your PIN and press **Send**."],
        figure: { kind: "ussd", screen: "pinEnter", alt: "USSD: OFSP Marketplace. Enter your 4-digit PIN." },
      },
      {
        title: "Choose from the main menu",
        body: ["Type the number of what you want and press **Send**."],
        figure: { kind: "ussd", screen: "main", alt: "USSD main menu: 1 My orders, 2 My payments, 3 Pickups, 4 Market prices, 5 Buyer requests, 6 Buy vines/inputs, 7 Farming advice, 8 Language, 9 My produce, 0 Exit." },
      },
    ],
    callouts: [
      { tone: "warning", text: "Keep your PIN secret. Nobody from OFSP Marketplace will ask for it. Do not let others dial with your phone." },
    ],
    related: ["ussd-menu", "ussd-orders", "ussd-trouble"],
    legacyIds: [`${U}#1-start-your-pin`],
  },
  {
    id: "ussd-menu",
    audience: AUD,
    category: "ussd",
    title: "Move around the USSD menu",
    summary: "The numbers for Back, Main menu, More and Exit, and what each menu item does.",
    keywords: ["back", "main menu", "more", "exit", "98", "99", "navigation", "menyu"],
    intro: ["Type a number and press **Send**. Lists show up to 5 items per screen. If you wait too long, the session ends: dial again and enter your PIN."],
    embed: "ussd-keys",
    points: [
      {
        title: "What does each menu item do?",
        body: [
          "**1. My orders**: accept orders and confirm payments. **2. My payments**: what buyers say they sent. **3. Pickups**: book a truck, say your produce was collected. **4. Market prices**. **5. Buyer requests**: offer your produce. **6. Buy vines/inputs**. **7. Farming advice**. **8. Language / Lugha**. **9. My produce**: your produce for sale, change a price, sell what a centre received.",
        ],
        figure: { kind: "ussd", screen: "main", alt: "USSD main menu with items 1 to 9 and 0 Exit." },
      },
      {
        title: "What needs the web app?",
        body: ["Photos, documents, receipts, approvals for lead farmers and price offers on your listings need the web app. Everything else works on USSD."],
      },
    ],
    related: ["ussd-start", "ussd-orders"],
    legacyIds: [`${U}#2-the-main-menu-and-moving-around`],
  },
  {
    id: "ussd-orders",
    audience: AUD,
    category: "ussd",
    title: "USSD: accept or decline an order",
    summary: "Answer a buyer's order with 1. My orders.",
    keywords: ["ussd order", "accept order", "decline order", "my orders", "new order", "agizo", "maagizo yangu"],
    steps: [
      {
        title: "Open My orders",
        body: ["Dial **{{ussd}}**, enter your PIN and choose **1** (**My orders**). Each line shows the kilograms, the total and the status."],
        figure: { kind: "ussd", screen: "orders", alt: "USSD My orders: a new order to accept, one where the buyer says they paid, one waiting for payment and one done." },
      },
      {
        title: "Choose the new order",
        body: ["Type the number of the order marked *New - accept?*. It shows the buyer, the variety, the price and the total."],
        figure: { kind: "ussd", screen: "orderNew", alt: "USSD order: buyer Sarah Mwangi, 50 kg Kabode at KSh 40 per kg, total KSh 2,000, 1 Accept order, 2 Decline order." },
      },
      {
        title: "Accept or decline",
        body: [
          "Type **1** (**Accept order**) if you have the produce. The screen says the buyer will be told to pay. Type **2** (**Decline order**) if you cannot sell it.",
        ],
      },
    ],
    callouts: [{ tone: "note", text: "For an accepted order waiting for payment, *1. Pickup details* shows the pickup place and date if a pickup is booked." }],
    related: ["ussd-payment", "answer-order"],
    legacyIds: [`${U}#3-my-orders-accept-or-decline`],
  },
  {
    id: "ussd-payment",
    audience: AUD,
    category: "ussd",
    title: "USSD: confirm a payment",
    summary: "A buyer says they paid: check your M-Pesa, then confirm or report it on USSD.",
    keywords: ["ussd payment", "confirm payment", "buyer says paid", "not received", "my payments", "malipo", "sijapokea"],
    hero: { kind: "illustration", name: "mpesa-sms", alt: "" },
    intro: [
      "The buyer pays you directly: by M-Pesa to your number, by bank, or in cash as you agree. OFSP Marketplace never holds your money and takes no fee. After paying, the buyer enters the M-Pesa code and you get an SMS.",
    ],
    steps: [
      {
        title: "Check your M-Pesa messages",
        body: ["Look for the amount and the code in the SMS from OFSP Marketplace."],
      },
      {
        title: "Open the order",
        body: ["Dial **{{ussd}}**, choose **1** (**My orders**) and the order marked *Buyer says paid*."],
        figure: { kind: "ussd", screen: "orderPaid", alt: "USSD order: Sarah Mwangi says they paid KSh 1,540, M-Pesa code QJK3XYZ7AB, 1 Yes I received KSh 1,540, 2 I have not received it." },
      },
      {
        title: "Confirm if the money is there",
        body: ["Type **1** (**Yes, I received KSh …**). The screen thanks you and the order moves on."],
      },
      {
        title: "Report it if the money is not there",
        body: ["Type **2** (**I have not received it**). You are asked again: type **1** to report. Our team calls you and the buyer."],
        figure: { kind: "ussd", screen: "disputeAsk", alt: "USSD: Report that you have not received KSh 1,540? We will tell the buyer and call you. 1 Yes, report it." },
      },
      {
        title: "See all your payments",
        body: ["Choose **2** (**My payments**) from the main menu. Choose a line to see the order, amount, status, M-Pesa code and date."],
        figure: { kind: "ussd", screen: "payments", alt: "USSD My payments: KSh 1,540 check M-Pesa, KSh 450 received." },
      },
    ],
    callouts: [{ tone: "warning", text: "Only confirm when you can see the money in your M-Pesa." }],
    related: ["ussd-orders", "confirm-payment"],
    legacyIds: [`${U}#4-the-money-moment-confirm-payment`, `${U}#5-my-payments`],
  },
  {
    id: "ussd-pickups",
    audience: AUD,
    category: "ussd",
    title: "USSD: book a pickup and say it was collected",
    summary: "Book space on a truck with 3. Pickups, cancel it, or say your produce was collected.",
    keywords: ["ussd pickup", "book pickup", "truck", "collected", "cancel pickup", "uchukuzi"],
    steps: [
      {
        title: "Open Pickups",
        body: ["Choose **3** (**Pickups**), then **1** (**Book a pickup**) and the collection centre."],
        figure: { kind: "ussd", screen: "pickupsMenu", alt: "USSD Pickups: 1 Book a pickup, 2 My pickups." },
      },
      {
        title: "Choose a date",
        body: ["Each line shows the date, time and free space. Choose one, then type **1** (*Book this date*)."],
        figure: { kind: "ussd", screen: "dates", alt: "USSD pickup dates for Kangundo Aggregation Center, with the time and free kg for each." },
      },
      {
        title: "Say how many kg and book",
        body: ["Type how many kg, check the summary and type **1** (**Yes, book**). You get an SMS before the truck comes."],
        figure: { kind: "ussd", screen: "pickupConfirm", alt: "USSD: confirm booking 150 kg on the chosen date, 1 Yes book, 2 No." },
      },
      {
        title: "When the truck has taken it",
        body: [
          "Choose **3** → **2** (**My pickups**) and the pickup. **1. Cancel pickup** cancels it; **2. My produce was collected** records the pickup. Choose the variety, then the grade (your best guess; the centre checks it).",
        ],
        figure: { kind: "ussd", screen: "bookingDetail", alt: "USSD pickup: 150 kg, date and place, 1 Cancel pickup, 2 My produce was collected." },
      },
    ],
    callouts: [{ tone: "note", text: "The pickup receipt with its QR code is in the web app (**Pickups** → **Receipt**)." }],
    related: ["book-pickup", "pickup-collected"],
    legacyIds: [`${U}#6-pickups`],
  },
  {
    id: "ussd-prices-requests",
    audience: AUD,
    category: "ussd",
    title: "USSD: prices and buyer requests",
    summary: "See today's prices and offer produce at a centre to a buyer who needs it.",
    keywords: ["market prices", "ussd prices", "buyer requests", "offer produce", "bei ya soko", "maombi"],
    steps: [
      {
        title: "Check today's prices",
        body: ["Choose **4** (**Market prices**). It shows prices from recent sales for each variety and grade, or *Not enough sales yet*."],
        figure: { kind: "ussd", screen: "prices", alt: "USSD Prices now per kg: Kabode grade B and Kenya grade A." },
      },
      {
        title: "Open Buyer requests",
        body: ["Choose **5** (**Buyer requests**) and a request. It shows the buyer, kg, variety, date and price. Type **1** (**Offer my produce**)."],
        figure: { kind: "ussd", screen: "requestDetail", alt: "USSD: Sarah Mwangi wants 300 kg Kabode by 9 Dec 2026, price KSh 44 per kg, 1 Offer my produce." },
      },
      {
        title: "Choose your produce, price and kg",
        body: ["Choose your produce at the collection centre, type your price per kg, then how many kg."],
      },
      {
        title: "Send the offer",
        body: ["Check and type **1** (**Yes, send**). The screen says your offer was sent to the buyer."],
        figure: { kind: "ussd", screen: "offerConfirm", alt: "USSD: confirm the offer of your Kabode at your price, 1 Yes send." },
      },
    ],
    callouts: [
      { tone: "note", text: "You can only offer produce that is already at a collection centre. Requests with documents are answered in the web app." },
    ],
    related: ["buyer-requests-farmer", "ussd-my-produce"],
    legacyIds: [`${U}#7-market-prices`, `${U}#8-buyer-requests`],
  },
  {
    id: "ussd-inputs-advice",
    audience: AUD,
    category: "ussd",
    title: "USSD: buy vines and read advice",
    summary: "Order vines or inputs with 6, and read your officer's advice with 7.",
    keywords: ["ussd vines", "inputs", "advice", "farming advice", "pembejeo", "ushauri"],
    points: [
      {
        title: "How do I order vines or inputs?",
        body: [
          "Choose **6** (**Buy vines/inputs**) and a product. Type how many, check the total and type **1** (*Yes, order*). The shop confirms by SMS. You pay the shop when you collect.",
        ],
        figure: { kind: "ussd", screen: "inputDetail", alt: "USSD: Kabode vines (certified), KSh 5 per cutting, 800 available, collect at Nairobi, how many?" },
      },
      {
        title: "How do I read advice?",
        body: ["Choose **7** (**Farming advice**) and a title. The same advice also comes by SMS and in the web app."],
        figure: { kind: "ussd", screen: "advice", alt: "USSD Farming advice list with one title." },
      },
    ],
    related: ["buy-inputs", "farmer-advice"],
    legacyIds: [`${U}#9-buy-vinesinputs`, `${U}#10-farming-advice`],
  },
  {
    id: "ussd-language",
    audience: AUD,
    category: "ussd",
    title: "USSD: change the language",
    summary: "Switch USSD between Kiswahili and English with 8.",
    keywords: ["lugha", "language", "kiswahili", "english", "ussd language"],
    steps: [
      {
        title: "Choose 8",
        body: ["From the main menu choose **8** (**Language / Lugha**)."],
        figure: { kind: "ussd", screen: "language", alt: "USSD: Chagua lugha / Choose language, 1 Kiswahili, 2 English." },
      },
      {
        title: "Choose your language",
        body: ["Type **1** for Kiswahili or **2** for English."],
      },
      {
        title: "Keep using it",
        body: ["Your choice is remembered. The web app and your SMS use it too. The menu starts in English until you choose."],
      },
    ],
    related: ["language", "ussd-start"],
    legacyIds: [`${U}#11-language--lugha`],
  },
  {
    id: "ussd-my-produce",
    audience: AUD,
    category: "ussd",
    title: "USSD: my produce, prices and produce a centre received",
    summary: "See your produce, change a price, and say yes to sell produce a centre weighed.",
    keywords: ["my produce", "change price", "ready to sell", "centre received", "sell at", "keep at centre", "mazao yangu"],
    steps: [
      {
        title: "Open My produce",
        body: [
          "Choose **9** (**My produce**). Each line ends with a word: *on sale*, *waiting* (for your lead farmer), *fix it* (returned; fix it in the web app) or *at centre*.",
        ],
        figure: { kind: "ussd", screen: "produce", alt: "USSD My produce: Kabode on sale, SPK004 to fix, Kabode at the centre." },
      },
      {
        title: "Change a price",
        body: [
          "Choose produce that is for sale, type **1** (**Change price**), type the new price per kg and type **1** to confirm. If it was approved, your lead farmer approves the new price first.",
        ],
        figure: { kind: "ussd", screen: "producePriceConfirm", alt: "USSD: change the price to KSh 42 per kg; the lead farmer must approve it again; 1 Yes change." },
      },
      {
        title: "Sell produce a centre received",
        body: [
          "When a centre weighs your produce you get an SMS. Open **9**, choose the produce waiting for you and choose to sell at the price shown, change the price, or keep it at the centre.",
        ],
        figure: { kind: "ussd", screen: "produceAwaiting", alt: "USSD: Kabode grade A 50 kg at Kangundo. Sell at KSh 38.50/kg? 1 Yes, sell, 2 Change price, 3 Keep at centre." },
      },
    ],
    callouts: [{ tone: "note", text: "Your lead farmer checks it, then buyers can see it. Until you answer, buyers do not see it." }],
    related: ["ready-to-sell", "my-produce"],
    legacyIds: [`${U}#12-my-produce`],
  },
  {
    id: "ussd-trouble",
    audience: AUD,
    category: "problems",
    title: "USSD: when something goes wrong",
    summary: "Wrong or forgotten PIN, locked menu, number not registered, the session ends.",
    keywords: ["wrong pin", "locked", "forgot pin", "not registered", "session ended", "pin imefungwa"],
    points: [
      {
        title: "I typed a wrong PIN",
        body: ["You have 3 tries. After 3 wrong PINs USSD is locked for 30 minutes; if it happens again the wait gets longer (60, then 120 minutes, up to 24 hours)."],
        figure: { kind: "ussd", screen: "pinLocked", alt: "USSD: Too many wrong PINs. USSD is locked. Try again in 30 minutes or call OFSP support." },
      },
      {
        title: "I forgot my PIN",
        body: ["Call OFSP support. They can unlock your account or reset the PIN so you create a new one at your next dial. The web app keeps working with your password."],
      },
      {
        title: "It says “This number is not registered”",
        body: ["Dial from your registered phone, or ask your lead farmer or extension officer to register you. USSD is for farmers and lead farmers; others use the web app."],
      },
      {
        title: "It says “This order has changed” or the session ends",
        body: ["Someone changed the order (for example the buyer cancelled), or the session timed out. Dial again; nothing you did not confirm was saved."],
      },
      {
        title: "No network at all",
        body: ["USSD needs mobile signal but no data. Move to a place with signal and dial again."],
      },
    ],
    related: ["ussd-start", "login-trouble"],
    legacyIds: [`${U}#15-if-something-goes-wrong`],
  },
];
