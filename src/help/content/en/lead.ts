import type { HelpGuide } from "../../types.ts";

const L = "USER_GUIDE_LEAD_FARMER";

/** Lead farmer: checking members' listings. Everything else is in the farmer guides. */
export const lead: HelpGuide[] = [
  {
    id: "lead-check",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Check a member's listing",
    summary: "What to look at before you approve or return a listing from your group.",
    keywords: ["approvals", "approve", "check listing", "members", "group", "market price", "kuidhinisha", "kikundi"],
    hero: { kind: "illustration", name: "approve-listing", alt: "" },
    intro: [
      "When a member puts produce up for sale, you get an SMS and the number on **Approvals** goes up. This includes produce a member delivered to a centre, once they said yes to the price.",
    ],
    steps: [
      {
        title: "Open Approvals",
        body: ["Press **Approvals** at the bottom, or **Check listings** (2) on Home when it shows how many are waiting (1)."],
        figure: { kind: "shot", id: "l-home", alt: "Lead farmer Home: listings to check (1) and Check listings (2)." },
      },
      {
        title: "Look at the listing",
        body: [
          "The **To check** tab (1) lists what is waiting. Check the farmer and when it was sent (**Call …** phones them), the variety, grade, price per kg and kilograms, the photos, the harvest date, the centre and the description.",
        ],
        figure: { kind: "shot", id: "l-approvals", alt: "Approvals: To check (1), the market price (2), Approve (3) and Return to farmer (4)." },
      },
      {
        title: "Compare the price",
        body: [
          "**Market: KSh …** (2) shows today's price from recent sales, with **… above market**, **… below market** or **Same as market** (or **No market price yet**).",
        ],
      },
      {
        title: "Decide",
        body: ["Press **Approve** (3) if all is right, or **Return to farmer** (4) if something must be fixed."],
      },
    ],
    action: { label: "Open Approvals", to: "/dashboard/lead-farmer" },
    related: ["lead-approve", "lead-return"],
    legacyIds: [`${L}#3-check-a-listing`, `${L}#2-where-things-are`],
  },
  {
    id: "lead-approve",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Approve a listing",
    summary: "Approve a member's listing so buyers can see and order it.",
    keywords: ["approve", "yes approve", "accept listing", "idhinisha"],
    steps: [
      {
        title: "Press Approve",
        body: ["On the listing, press **Approve**."],
      },
      {
        title: "Check the summary",
        body: ["The box shows what buyers will see (1), for example *John Mutua: Kabode, 200 kg at KSh 40 per kg. Buyers will see it.*"],
        figure: { kind: "shot", id: "l-approve", alt: "Approve this listing?: what buyers will see (1) and Yes, approve (2)." },
      },
      {
        title: "Press Yes, approve",
        body: ["Press **Yes, approve** (2). Buyers can now order it and the farmer gets an SMS. It shows under **Done today** as *Approved*."],
      },
    ],
    callouts: [{ tone: "note", text: "Approved by mistake? Call the farmer: they can **Stop selling** it in **My produce**, or the office can help." }],
    action: { label: "Open Approvals", to: "/dashboard/lead-farmer" },
    related: ["lead-check", "lead-return"],
    legacyIds: [`${L}#4-approve-a-listing`, `${L}#6-what-you-checked-today`],
  },
  {
    id: "lead-return",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Return a listing to the farmer",
    summary: "Send a listing back with what to fix: photo, price, grade or kg.",
    keywords: ["return", "reject", "send back", "fix", "wrong grade", "price too high", "rudisha"],
    steps: [
      {
        title: "Press Return to farmer",
        body: ["On the listing, press **Return to farmer**."],
      },
      {
        title: "Choose what to fix",
        body: ["Choose at least one reason (1): **Add a photo**, **Price is too high**, **Wrong grade**, **Wrong amount (kg)**."],
        figure: { kind: "shot", id: "l-return", alt: "Return to farmer: the reasons (1), Comment (optional) (2) and Return listing (3)." },
      },
      {
        title: "Add a comment",
        body: ["Write a **Comment (optional)** (2), for example *the roots in the photo look like grade B*."],
      },
      {
        title: "Send it back",
        body: ["Press **Return listing** (3). The farmer gets an SMS with your reason, fixes it and sends it again; it comes back to **To check**."],
      },
    ],
    action: { label: "Open Approvals", to: "/dashboard/lead-farmer" },
    related: ["lead-check", "my-produce"],
    legacyIds: [`${L}#5-return-a-listing-to-the-farmer`],
  },
  {
    id: "lead-more",
    audience: ["lead_farmer"],
    category: "lead",
    title: "Lead farmer: your own selling, joining farmers and problems",
    summary: "Where your pickups are, how farmers join, and what to do when a listing is missing.",
    keywords: ["lead farmer", "register farmer", "missing listing", "villages", "pickups", "ussd", "mkulima kiongozi"],
    points: [
      {
        title: "Where are my own pickups?",
        body: ["On your phone, **Pickups** is under **More** (the fourth bottom button is **Approvals**). Everything else works as for any farmer: selling, orders, payments."],
      },
      {
        title: "A farmer wants to join",
        body: ["Farmers cannot open an account themselves. Send their name, phone number and village to your extension officer or the OFSP Marketplace office. They get their password by SMS."],
      },
      {
        title: "A member's listing is not in my list",
        body: ["You see listings from farmers in your group and the villages the office gave you. If a farmer in your area is missing, ask the office to check your villages or the farmer's group."],
      },
      {
        title: "Can I approve on USSD?",
        body: ["No. Approving and returning need the web app. Your own orders, payments, pickups and prices work on USSD **{{ussd}}**. When a member changes the price of approved produce on USSD, it comes back to you to approve again."],
      },
    ],
    related: ["lead-check", "farmer-first-steps", "ussd-start"],
    legacyIds: [`${L}#7-your-own-selling-and-the-money-moment`, `${L}#8-registering-farmers`, `${L}#9-sms-and-ussd`, `${L}#11-if-something-goes-wrong`],
  },
];
