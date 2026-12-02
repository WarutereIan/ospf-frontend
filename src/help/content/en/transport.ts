import type { HelpGuide } from "../../types.ts";

const T = "USER_GUIDE_TRANSPORT_PROVIDER";
const AUD: HelpGuide["audience"] = ["transporter"];

/** Transporter guides: pickup trips farmers book, and delivery jobs to buyers. */
export const transport: HelpGuide[] = [
  {
    id: "transport-trip",
    audience: AUD,
    category: "t-trips",
    title: "Publish a pickup trip",
    summary: "Create a trip to a collection centre that farmers can book.",
    keywords: ["pickup trip", "pickup schedule", "create trip", "route", "price per kg", "publish", "safari"],
    hero: { kind: "illustration", name: "truck-pickup", alt: "" },
    intro: [
      "You do two kinds of work: pickup trips from farms to a collection centre that farmers book, and delivery jobs that take paid orders from a centre to buyers. Customers pay you directly; OFSP Marketplace takes no fee.",
    ],
    steps: [
      {
        title: "Open Pickup trips",
        body: ["Press **Pickup trips** at the bottom and **Create a pickup trip** (1)."],
        figure: { kind: "shot", id: "t-trips", alt: "Pickup trips: Create a pickup trip (1) and a trip (2)." },
      },
      {
        title: "Say where and when",
        body: [
          "Choose the **Centre** (1) you deliver to. Type the **Route** (2): the places you pass, so farmers know you come near them (for example *Kangundo – Tala – Kivaani*). Choose the date and start time.",
        ],
        figure: { kind: "shot", id: "t-trip-new", alt: "Create a pickup trip: Centre (1), Route (2) and Space on the truck (kg) (3)." },
      },
      {
        title: "Say how much space and the price",
        body: [
          "Type the **Space on the truck (kg)** (3). Choose a price for farmers if you want: none, per kg, or for the whole trip. Farmers see this price before they book.",
        ],
      },
      {
        title: "Add the vehicle and publish",
        body: ["Add the vehicle, number plate, driver's name and phone and notes (all optional), and press **Create and publish**. Farmers can now book the trip."],
      },
    ],
    action: { label: "Open Pickup trips", to: "/dashboard/transport-provider/pickup-schedules" },
    related: ["transport-bookings", "transport-change-trip"],
    legacyIds: [`${T}#3-create-a-pickup-trip`, `${T}#1-sign-in-and-first-steps`, `${T}#2-where-things-are`],
  },
  {
    id: "transport-bookings",
    audience: AUD,
    category: "t-trips",
    title: "Collect from farms and confirm pickups",
    summary: "See who booked, weigh at the farm and confirm each pickup.",
    keywords: ["bookings", "picked up", "farm pickup", "weight at pickup", "receipt", "see bookings"],
    steps: [
      {
        title: "Open the trip",
        body: ["Press **See bookings** on a trip (**Pickup trips** has *Coming up* and *Past*). Farm pickups for the next 3 days are also on **Jobs**."],
      },
      {
        title: "Check who to collect",
        body: ["**To collect** (1) lists each farmer, variety, kg booked, pickup place, photos and **Call …**."],
        figure: { kind: "shot", id: "t-trip", alt: "A trip: To collect (1), Change trip (2) and Cancel trip (3)." },
      },
      {
        title: "Weigh and confirm",
        body: [
          "At the farm, weigh the produce and press **Picked up**. Type the **Weight at pickup (kg)**, check the variety and grade, and press **Picked up**. The centre weighs it again on arrival.",
        ],
      },
      {
        title: "Give a receipt",
        body: ["The booking moves to *Collected*. Press **Receipt** for the pickup receipt (**Print**). The farmer can also confirm the pickup in their app."],
      },
    ],
    action: { label: "Open Pickup trips", to: "/dashboard/transport-provider/pickup-schedules" },
    related: ["transport-trip", "transport-change-trip"],
    legacyIds: [`${T}#4-bookings-and-confirming-pickups`],
  },
  {
    id: "transport-change-trip",
    audience: AUD,
    category: "t-trips",
    title: "Change or cancel a trip",
    summary: "Change the date, price or space of a trip, or cancel it, before it starts.",
    keywords: ["change trip", "cancel trip", "edit schedule", "move trip", "broke down", "badilisha safari"],
    points: [
      {
        title: "How do I change a trip?",
        body: [
          "Open the trip and press **Change trip** (2). Change the route, date, time, space, price, vehicle or driver and press **Save changes**. Farmers who booked are told about changes to the date, time or price, and their bookings move with the trip.",
        ],
        figure: { kind: "shot", id: "t-trip", alt: "A trip: To collect (1), Change trip (2) and Cancel trip (3)." },
      },
      {
        title: "How do I cancel it?",
        body: ["Press **Cancel trip** (3), write a reason (sent to the farmers, for example *the lorry broke down*) and confirm. Farmers who booked get an SMS."],
      },
      {
        title: "It says the space cannot be less",
        body: ["Farmers already booked that many kg. Keep the space at least as large as the bookings."],
      },
    ],
    related: ["transport-trip", "transport-bookings"],
    legacyIds: [`${T}#5-change-or-cancel-a-trip`],
  },
  {
    id: "transport-job",
    audience: AUD,
    category: "t-jobs",
    title: "Take a delivery job",
    summary: "Accept a job to take a buyer's order from the centre, at a price you agree.",
    keywords: ["job", "delivery job", "accept job", "new jobs", "price agreed", "give back", "boda", "boda boda", "kazi"],
    hero: { kind: "illustration", name: "delivery-door", alt: "" },
    steps: [
      {
        title: "Look at new jobs",
        body: [
          "Open **Jobs**. **New jobs you can take** (2) shows the produce and kg, the order, where to pick up and deliver, the customer and their note. Your accepted jobs are under **My jobs** (1).",
        ],
        figure: { kind: "shot", id: "t-jobs", alt: "Jobs: My jobs (1) and New jobs you can take (2)." },
      },
      {
        title: "Agree the price",
        body: ["Call the customer (**Call …**) and agree the price."],
      },
      {
        title: "Accept the job",
        body: ["Press **Accept job**, type the **Price agreed with the customer (KSh)** (the customer sees it) and confirm. The job moves to **My jobs**."],
      },
    ],
    callouts: [{ tone: "note", text: "If you cannot do it, press **I can't do this job** and confirm. It is offered to other transporters again; call the customer to explain." }],
    action: { label: "Open Jobs", to: "/dashboard/transport-provider/jobs" },
    related: ["transport-road", "transport-paid"],
    legacyIds: [`${T}#6-take-a-delivery-job`],
  },
  {
    id: "transport-road",
    audience: AUD,
    category: "t-jobs",
    title: "On the road: pick up, update, deliver",
    summary: "Pick up at the centre, tell the customer where you are, and prove the delivery.",
    keywords: ["picked up", "send an update", "location", "arrival time", "delivered", "proof of delivery", "photo"],
    steps: [
      {
        title: "Wait for the centre",
        body: ["If the centre has not released the order yet, the job says it is waiting for the centre. Call the centre to agree a time."],
      },
      {
        title: "Pick it up",
        body: ["At the centre, after the hand-over, press **I picked it up**. The job shows *Picked up, on the way*."],
      },
      {
        title: "Send updates",
        body: [
          "Press **Send an update**: type **Where are you now?** or press **Add my phone's location**, add the **Expected arrival time** and a note, and send it. The customer sees it.",
        ],
      },
      {
        title: "Deliver with a photo",
        body: [
          "At the customer, press **Delivered**. Add a photo of the delivery (for example the produce at the gate or the signed note) and a note (*received by the store keeper, Jane*), and press **Yes, delivered**.",
        ],
        figure: { kind: "illustration", name: "delivery-door", alt: "A driver handing a sack to a buyer at the door, with a camera for the proof photo." },
      },
    ],
    callouts: [{ tone: "warning", text: "Only confirm the delivery when the customer has the produce. Your photo and note are your record if there is a dispute." }],
    action: { label: "Open Jobs", to: "/dashboard/transport-provider/jobs" },
    related: ["transport-job", "transport-paid"],
    legacyIds: [`${T}#7-on-the-road-picked-up-updates-delivered`],
  },
  {
    id: "transport-paid",
    audience: AUD,
    category: "t-jobs",
    title: "Close the job and see your earnings",
    summary: "Close a delivered job, record when the customer paid, and see what is still owed.",
    keywords: ["close job", "earnings", "paid", "mark as paid", "not paid yet", "receipt", "mapato"],
    steps: [
      {
        title: "Close the job",
        body: ["After delivery, press **Close job**. Tick **The customer has paid me** if they already paid, and close it. The job moves to **Earnings**."],
      },
      {
        title: "Record a later payment",
        body: ["If they pay later, open **Earnings**, press **Mark as paid** on the job, type the **M-Pesa code (Optional)** and press **Yes, I was paid**."],
      },
      {
        title: "Check your earnings",
        body: [
          "**Earnings** has the period (1) (this month, last month, all time or your dates), paid / not paid yet, and the totals (2): agreed prices, paid to you and still to collect. Each job has **Receipt** (**Print**).",
        ],
        figure: { kind: "shot", id: "t-earnings", alt: "Earnings: the period (1) and the totals (2)." },
      },
    ],
    callouts: [{ tone: "note", text: "The customer pays you directly (M-Pesa, bank or cash, as you agreed). OFSP Marketplace does not hold money." }],
    action: { label: "Open Earnings", to: "/dashboard/earnings" },
    related: ["transport-job", "transport-road"],
    legacyIds: [`${T}#8-close-the-job-and-get-paid`, `${T}#9-earnings-and-receipts`],
  },
  {
    id: "transport-trouble",
    audience: AUD,
    category: "problems",
    title: "Transporter: when something goes wrong",
    summary: "A job someone else took, a time that passed, location errors and disputes.",
    keywords: ["problem", "could not accept", "someone took it", "location", "dispute", "tatizo"],
    points: [
      {
        title: "“Could not accept this job. Someone may have taken it.”",
        body: ["Another transporter accepted it first."],
      },
      {
        title: "“That time has already passed today.”",
        body: ["Choose a later time or another day for the trip."],
      },
      {
        title: "Could not get your location",
        body: ["Type the place instead."],
      },
      {
        title: "A dispute about a delivery",
        body: ["If the customer reports a problem, the office calls. Your delivery photo and note are your record."],
      },
    ],
    related: ["transport-road", "no-network"],
    legacyIds: [`${T}#11-if-something-goes-wrong`],
  },
];
