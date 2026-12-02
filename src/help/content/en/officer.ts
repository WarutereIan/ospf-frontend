import type { HelpGuide } from "../../types.ts";

const O = "USER_GUIDE_EXTENSION_OFFICER";
const AUD: HelpGuide["audience"] = ["officer"];

/** Extension officer guides (desk). */
export const officer: HelpGuide[] = [
  {
    id: "officer-area",
    audience: AUD,
    category: "o-area",
    title: "My area this week",
    summary: "What happened in your area this week, the 12-week trend and quick downloads.",
    keywords: ["my area", "dashboard", "this week", "trend", "farmers by ward", "officer home", "eneo langu"],
    hero: { kind: "illustration", name: "officer-advice", alt: "" },
    intro: [
      "You see only the area an administrator assigned to you (a county, sub-county or ward). Until that is set you see no farmers.",
    ],
    points: [
      {
        title: "What is on My area?",
        body: [
          "**Your area: …** and the last 7 days (1): produce listed, orders, deliveries to centres and advice sent. Then farmers (registered, active, joined this month), collection centres, produce delivered in the last 12 weeks (with a table), farmers by ward, **Reports for your area** (2) and what happened this week.",
        ],
        figure: { kind: "shot", id: "o-area", alt: "My area this week: the last 7 days (1) and Reports for your area (2)." },
      },
      {
        title: "How do I download a report?",
        body: [
          "Under **Reports for your area**, press **Farmers**, **Deliveries to centres** or **Orders**. A CSV file downloads (it opens in Excel). Only farmers and records inside your area are included.",
        ],
      },
    ],
    action: { label: "Open My area", to: "/dashboard/county-officer" },
    related: ["officer-farmers", "officer-advice"],
    legacyIds: [`${O}#3-my-area-this-week`, `${O}#4-download-reports-for-your-area`, `${O}#1-sign-in-and-first-steps`, `${O}#2-where-things-are`],
  },
  {
    id: "officer-farmers",
    audience: AUD,
    category: "o-area",
    title: "Find and filter farmers",
    summary: "Search the farmers in your area, filter by place or group, download the list.",
    keywords: ["farmers", "find farmer", "filter", "ward", "group", "csv", "download", "wakulima"],
    steps: [
      {
        title: "Open Farmers",
        body: ["Open **Farmers**. The list starts on your own area, with name, phone, place and joined date."],
        figure: { kind: "shot", id: "o-farmers", alt: "Farmers: Find a farmer (1), Filter (2) and Download farmers (CSV) (3)." },
      },
      {
        title: "Search or filter",
        body: ["Type in **Find a farmer** (1) (name or phone), or press **Filter** (2) and choose the sub-county, ward and farmer group. **Clear filters** resets them."],
      },
      {
        title: "Download the list",
        body: ["Press **Download farmers (CSV)** (3). It has the same filters as the screen."],
      },
      {
        title: "Open a farmer",
        body: ["Press a farmer's name to see their phone, joined date, last use, farm size, group, produce for sale and recent orders. Press **Send advice to this farmer** to write to them only."],
      },
    ],
    action: { label: "Open Farmers", to: "/dashboard/county-officer/farmers" },
    related: ["officer-area", "officer-advice"],
    legacyIds: [`${O}#5-find-and-filter-farmers`],
  },
  {
    id: "officer-quality",
    audience: AUD,
    category: "o-area",
    title: "Quality, location summary and centres",
    summary: "Grades the centres gave, sales and stock by place, and the centres in your area.",
    keywords: ["quality standards", "grades", "location summary", "sales by place", "centres", "map", "ubora"],
    points: [
      {
        title: "What is Quality standards?",
        body: [
          "The grades and checks the centres in your area recorded. Choose the period, sub-county, type of centre and centre (1). You see deliveries weighed, checks that met the standard, rejections, grades given, the checks table, grades week by week and by centre. Press **Download CSV** (2).",
        ],
        figure: { kind: "shot", id: "o-quality", alt: "Quality standards: the filters (1) and Download CSV (2)." },
      },
      {
        title: "What is Location summary?",
        body: ["For planning and reports: sales by place or stock by place, for a period, grouped by county, sub-county or ward. An order counts as sold once it is delivered or collected. **Download CSV**."],
      },
      {
        title: "What is Collection centres?",
        body: ["The centres in your area: totals (1), and for each centre (2) its manager (**Call**), stock, space, today's in and out and status, with a map."],
        figure: { kind: "shot", id: "o-centres", alt: "Collection centres: the totals (1) and a centre (2)." },
      },
    ],
    related: ["officer-area"],
    legacyIds: [`${O}#6-quality-standards`, `${O}#7-location-summary`, `${O}#8-collection-centres`],
  },
  {
    id: "officer-advice",
    audience: AUD,
    category: "o-area",
    title: "Send advice to farmers",
    summary: "Send advice by SMS and in the app to your area, a ward, a group or one farmer.",
    keywords: ["advice", "advisory", "sms", "message farmers", "send", "broadcast", "ushauri"],
    steps: [
      {
        title: "Open Send advice",
        body: ["Open **Send advice** in the menu (or **Send advice** on **My area**, or **Send advice to this farmer** on a farmer page)."],
      },
      {
        title: "Choose who gets it",
        body: [
          "Under **Who should get it?** (1) choose your whole area, one sub-county, one ward, one farmer group, or one farmer. The screen shows how many farmers it will reach, by SMS and in the app.",
        ],
        figure: { kind: "shot", id: "o-advice", alt: "Send advice: Who should get it? (1), Title (2) and Message (3)." },
      },
      {
        title: "Write the advice",
        body: [
          "Choose a topic, write the **Title** (2) and the **Message** (3). Write in the language farmers read (Kiswahili for most). The counter shows the letters and how many SMS it takes (160 letters is one SMS).",
        ],
      },
      {
        title: "Send it",
        body: ["Press **Send to … farmers**. For more than 20 people you are asked to check once more before it goes."],
      },
    ],
    callouts: [
      { tone: "warning", text: "An SMS cannot be taken back. Check the area and the words before you send." },
      { tone: "note", text: "**Advice sent** lists what you sent and how many it reached. Farmers also find it in **More** → **Advice** and on USSD (**7. Farming advice**)." },
    ],
    action: { label: "Open Send advice", to: "/dashboard/county-officer/advisory" },
    related: ["officer-farmers", "farmer-advice"],
    legacyIds: [`${O}#9-send-advice-to-farmers`],
  },
  {
    id: "officer-trouble",
    audience: AUD,
    category: "problems",
    title: "Officer: registering farmers and problems",
    summary: "How farmers get registered, no farmers shown, payment disputes and locked USSD.",
    keywords: ["register farmer", "no farmers", "area not set", "dispute", "locked", "tatizo"],
    points: [
      {
        title: "How do I register a farmer?",
        body: ["Farmers cannot sign up themselves. Send their name, phone, county, sub-county, ward, village and group to OFSP Marketplace staff, who add them under **Users**. The farmer gets a password by SMS and can also use USSD **{{ussd}}**."],
      },
      {
        title: "I see no farmers",
        body: ["Your area is not set yet. Ask an administrator to set the area you can see on your account."],
      },
      {
        title: "A farmer reports a payment dispute",
        body: ["The farmer presses **I have not received it** on the order (or **2** on USSD), and the office calls both sides. Tell the farmer not to confirm a payment they did not receive."],
      },
      {
        title: "A farmer is locked out of USSD",
        body: ["After 3 wrong PINs it unlocks after 30 minutes. For a forgotten PIN, OFSP support can reset it."],
      },
    ],
    related: ["officer-area", "ussd-trouble"],
    legacyIds: [`${O}#10-registering-farmers`, `${O}#12-if-something-goes-wrong`],
  },
];
