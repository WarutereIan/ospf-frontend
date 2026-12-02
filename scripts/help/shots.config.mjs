/**
 * Screenshot recipes for the how-to guides: one per id in SHOTS
 * (src/help/types.ts). Run with one command against any running stack:
 *
 *   BASE=http://localhost:5295 API=http://localhost:3195/api/v1 npm run help:shots
 *   npm run help:shots -- --only f-order-new,b-pay --lang en
 *
 * The recipes create the data they need through the API (orders, payments,
 * pickup trips, requests, price offers…), find-or-create so a re-run does not
 * pile up data, and sign each role in once (sessions are kept in
 * node_modules/.cache/help-shots; sign-in is limited to 10 a minute).
 * Phones are 360×740 at 2×, desk screens 1366×768. Every shot is taken with
 * the English UI and with the Kiswahili UI.
 *
 * Demo accounts come from the backend seed; override them with
 * HELP_SHOTS_USERS='{"farmer":["phone or email","password"],…}'.
 * The stack must be a test stack: data is created on it. Non-local stacks
 * are refused unless HELP_SHOTS_ALLOW_REMOTE=1.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Api, STATE_DIR, list, mpesaCode, nairobiDate, rx, samplePdf, stateFile, word } from "./shots-lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const BASE = (process.env.BASE ?? "http://localhost:5173").replace(/\/$/, "");
const API_BASE = (process.env.API ?? "http://localhost:3000/api/v1").replace(/\/$/, "");
for (const u of [BASE, API_BASE]) {
  const host = new URL(u).hostname;
  if (!["localhost", "127.0.0.1", "0.0.0.0"].includes(host) && process.env.HELP_SHOTS_ALLOW_REMOTE !== "1") {
    throw new Error(`Refusing to create help data on ${u}. Use a local test stack, or set HELP_SHOTS_ALLOW_REMOTE=1.`);
  }
}

const USERS = {
  farmer: ["john.mutua@example.com", "User#Pass123"],
  lead: ["kamau.lead@example.com", "User#Pass123"],
  buyer: ["sarah.mwangi@example.com", "User#Pass123"],
  centre: ["peter.kariuki@example.com", "User#Pass123"],
  transporter: ["james.omondi@example.com", "User#Pass123"],
  input: ["grace.njeri@example.com", "User#Pass123"],
  officer: ["david.kimani@example.com", "User#Pass123"],
  staff: ["mary.wanjiku@example.com", "Staff#Pass123"],
  admin: ["admin@jirani-ofsp.com", "Admin#Pass123"],
  ...(process.env.HELP_SHOTS_USERS ? JSON.parse(process.env.HELP_SHOTS_USERS) : {}),
};

const api = new Api(API_BASE, BASE);

// ---------------------------------------------------------------- SHOTS (parsed from src/help/types.ts)
const typesSrc = fs.readFileSync(path.join(ROOT, "src/help/types.ts"), "utf8");
const shotsBlock = typesSrc.slice(typesSrc.indexOf("export const SHOTS = {"), typesSrc.indexOf("} as const;", typesSrc.indexOf("export const SHOTS = {")));
const SHOTS = {};
for (const m of shotsBlock.matchAll(/^\s*"?([a-z0-9-]+)"?:\s*\n?\s*"((?:[^"\\]|\\.)*)",?$/gm)) {
  SHOTS[m[1]] = { about: m[2], marks: [...m[2].matchAll(/\((\d)\)/g)].map((x) => Number(x[1])) };
}

// ---------------------------------------------------------------- sign-in (one per role, throttled)
const signIns = [];
async function throttle() {
  const now = Date.now();
  while (signIns.length && now - signIns[0] > 60_000) signIns.shift();
  if (signIns.length >= 8) await new Promise((r) => setTimeout(r, 61_000 - (now - signIns[0])));
  signIns.push(Date.now());
}

async function signIn(page, role) {
  const [id, pw] = USERS[role];
  await throttle();
  await page.goto(`${BASE}/login`);
  await page.locator("input[autocomplete=username]").fill(id);
  await page.locator("input[autocomplete=current-password]").fill(pw);
  await page.locator("input[autocomplete=current-password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
  await page.waitForTimeout(800);
  fs.mkdirSync(STATE_DIR, { recursive: true });
  await page.context().storageState({ path: stateFile(BASE, role) });
}

/** Make sure every role has a working session (API calls reuse the browser's token). */
async function ensureSessions(browserPage, roles) {
  for (const role of roles) {
    const f = stateFile(BASE, role);
    let ok = false;
    if (fs.existsSync(f)) {
      const r = await api.get(role, "/auth/me").catch(() => null);
      ok = !!r;
    }
    if (!ok) {
      const ctx = await browserPage.context().browser().newContext();
      const p = await ctx.newPage();
      await signIn(p, role);
      await ctx.close();
    }
  }
}

// ---------------------------------------------------------------- data (find or create)
const D = {};
const memo = (name, fn) => async (...a) => (D[name] ??= await fn(...a));

const me = memo("me", async () => {
  const out = {};
  for (const role of ["farmer", "lead", "buyer", "centre", "transporter", "input"]) out[role] = await api.get(role, "/users/me");
  return out;
});

const centre = memo("centre", async () => {
  const centers = list(await api.get("centre", "/aggregation/centers"));
  const mine = (await me()).centre?.profile?.aggregationCenterId;
  return centers.find((c) => c.id === mine) ?? centers.find((c) => /kangundo/i.test(c.name)) ?? centers[0];
});

/** Kabode grade B in stock at the centre for John (a walk-in through the API), so orders can be released. */
const kabodeStock = memo("kabodeStock", async () => {
  const c = await centre();
  const batches = list(await api.get("centre", `/aggregation/inventory/batches?centerId=${c.id}`));
  const have = batches.find((b) => String(b.variety).toUpperCase() === "KABODE" && String(b.qualityGrade) === "B" && Number(b.availableQuantity ?? b.quantity) >= 100);
  if (have) return have;
  const f = (await me()).farmer;
  return api.post("centre", "/aggregation/stock-in", { centerId: c.id, farmerId: f.id, variety: "KABODE", quantity: 300, qualityGrade: "B", notes: "Sorted roots" }, { ok: false });
});

/**
 * Today's price needs at least 3 other farmers selling the same kind (AUDIT3 §2),
 * so the stack gets two more demo farmers (made by the administrator) who, with
 * the lead farmer, put Kabode grade B on sale. Without this the "Sell at KSh …?"
 * card has no price to suggest.
 */
const SELLERS = [
  { phone: "+254700100201", email: "mary.mutiso@example.com", firstName: "Mary", lastName: "Mutiso", price: 37 },
  { phone: "+254700100202", email: "peter.kioko@example.com", firstName: "Peter", lastName: "Kioko", price: 41 },
];
const SELLER_PASSWORD = "Demo#Pass123";
const marketSellers = memo("marketSellers", async () => {
  const existing = list(await api.get("admin", "/users?limit=200&role=FARMER"));
  for (const sl of SELLERS) {
    if (!existing.some((u) => u.email === sl.email || u.phone === sl.phone)) {
      await api.post("admin", "/users", {
        email: sl.email, phone: sl.phone, password: SELLER_PASSWORD, role: "FARMER",
        profile: { firstName: sl.firstName, lastName: sl.lastName, county: "Machakos", subcounty: "Kangundo", ward: "Kangundo" },
      }, { ok: false });
    }
    await api.loginAs(sl.email, sl.email, SELLER_PASSWORD).catch(() => null);
  }
  const sellers = [...SELLERS.map((x) => ({ role: x.email, price: x.price })), { role: "lead", price: 39 }];
  const c = await centre();
  for (const sl of sellers) {
    const mine = list(await api.get(sl.role, "/marketplace/listings?mine=true").catch(() => [])).concat(list(await api.get("buyer", "/marketplace/listings?status=ACTIVE&limit=100")));
    const meId = (await api.get(sl.role, "/users/me").catch(() => null))?.id;
    if (!meId) continue;
    if (mine.some((l) => (l.farmerId === meId || l.farmer?.id === meId) && l.status === "ACTIVE" && String(l.variety).toUpperCase() === "KABODE")) continue;
    const l = await api.post(sl.role, "/marketplace/listings", {
      variety: "KABODE", quantity: 300, pricePerKg: sl.price, qualityGrade: "B", harvestDate: new Date().toISOString(),
      location: "Kangundo", county: "Machakos", productType: "FRESH_ROOTS", aggregationCenterId: c?.id,
    }, { ok: false });
    if (l?.id) {
      const ok = await api.post("lead", `/marketplace/listings/${l.id}/approve`, {}, { ok: false });
      if (ok?.error) await api.post("staff", `/marketplace/listings/${l.id}/approve`, {}, { ok: false });
    }
  }
  return true;
});

/** Produce the centre weighed for John, waiting for him to say yes, with a suggested price. */
const readyToSell = memo("readyToSell", async () => {
  await marketSellers();
  const f = (await me()).farmer;
  const mine = list(await api.get("farmer", `/marketplace/listings?farmerId=${f.id}`));
  const waiting = mine.filter((l) => l.status === "AWAITING_FARMER");
  // Older waiting produce without a price would crowd Home: keep it at the centre.
  for (const l of waiting.filter((x) => !(Number(x.suggestedPricePerKg ?? x.pricePerKg) > 0))) {
    await api.post("farmer", `/marketplace/listings/${l.id}/keep-at-centre`, {}, { ok: false });
  }
  const priced = waiting.find((x) => Number(x.suggestedPricePerKg ?? x.pricePerKg) > 0);
  if (priced) return priced;
  const c = await centre();
  return api.post("centre", "/aggregation/stock-in", { centerId: c.id, farmerId: f.id, variety: "KABODE", quantity: 50, qualityGrade: "B", notes: "Sorted roots" }, { ok: false });
});

/**
 * A load on its way from a ward centre to the main centre (for "Receive from
 * ward"): a ward centre linked to John's main centre, its manager (made by the
 * administrator), a delivery there and a transfer sent to the main centre.
 */
const WARD_MANAGER = { email: "ruth.ndunda@example.com", phone: "+254700100203", password: "Demo#Pass123" };
const wardLoad = memo("wardLoad", async () => {
  const main = await centre();
  const incoming = list(await api.get("centre", `/aggregation/transfers/incoming?centerId=${main.id}`).catch(() => []));
  if (incoming.length) return incoming[0];
  const centres = list(await api.get("admin", "/aggregation/centers"));
  let ward = centres.find((c) => String(c.centerType).toUpperCase() === "SATELLITE" && c.mainCenterId === main.id);
  if (!ward) {
    ward = await api.post("admin", "/aggregation/centers", {
      name: "Kangundo East Ward Centre", location: "Kangundo East, near the chief's office", county: "Machakos", subCounty: "Kangundo",
      centerType: "SATELLITE", mainCenterId: main.id, totalCapacity: 2000, status: "OPERATIONAL", coordinates: "-1.2833,37.3167",
    }, { ok: false });
    if (ward?.error) return null;
  }
  const users = list(await api.get("admin", "/users?limit=200&role=AGGREGATION_MANAGER"));
  if (!users.some((u) => u.email === WARD_MANAGER.email)) {
    await api.post("admin", "/users", {
      email: WARD_MANAGER.email, phone: WARD_MANAGER.phone, password: WARD_MANAGER.password, role: "AGGREGATION_MANAGER",
      profile: { firstName: "Ruth", lastName: "Ndunda", county: "Machakos", subcounty: "Kangundo", aggregationCenterId: ward.id },
    }, { ok: false });
  }
  await api.loginAs("ward", WARD_MANAGER.email, WARD_MANAGER.password);
  const f = (await me()).farmer;
  const tx = await api.post("ward", "/aggregation/stock-in", { centerId: ward.id, farmerId: f.id, variety: "KABODE", quantity: 120, qualityGrade: "B", notes: "Ward delivery" }, { ok: false });
  const batch = tx?.batchId ?? list(await api.get("ward", `/aggregation/inventory/batches?centerId=${ward.id}`))[0]?.batchId;
  if (!batch) return null;
  return api.post("ward", "/aggregation/stock-out", { centerId: ward.id, batchId: batch, quantity: 100, dispatchType: "TRANSFER", vehicleReg: "KCB 456C", driverName: "James Omondi", dispatchNotes: "For the main centre" }, { ok: false });
});

async function farmerListings() {
  const f = (await me()).farmer;
  return list(await api.get("farmer", `/marketplace/listings?farmerId=${f.id}`));
}

const activeListing = memo("activeListing", async () => {
  const mine = await farmerListings();
  let l = mine.find((x) => x.status === "ACTIVE" && Number(x.availableQuantity ?? x.quantity) >= 60);
  if (!l) {
    l = await api.post("farmer", "/marketplace/listings", {
      variety: "KABODE", quantity: 400, pricePerKg: 40, qualityGrade: "B", harvestDate: new Date().toISOString(),
      location: "Kangundo", county: "Machakos", productType: "FRESH_ROOTS", aggregationCenterId: (await centre())?.id,
    });
    const lead = await api.post("lead", `/marketplace/listings/${l.id}/approve`, {}, { ok: false });
    if (lead?.error) await api.post("staff", `/marketplace/listings/${l.id}/approve`, {});
  }
  return l;
});

async function buyerOrders() {
  return list(await api.get("buyer", "/marketplace/orders?limit=100"));
}

async function newOrder(qty = 10, extra = {}) {
  const l = await activeListing();
  return api.post("buyer", "/marketplace/orders", { listingId: l.id, quantity: qty, fulfillmentType: "self_pickup", ...extra });
}

/** An order of John's from Sarah in `status` (made by walking it through the real steps). */
async function orderIn(status) {
  const f = (await me()).farmer;
  const found = (await buyerOrders()).find((o) => o.status === status && (o.farmerId === f.id || o.farmer?.id === f.id));
  if (found) return found;
  const o = await newOrder(10);
  if (status === "ORDER_PLACED") return o;
  await api.put("farmer", `/marketplace/orders/${o.id}/status`, { status: "ORDER_ACCEPTED" });
  if (status === "ORDER_ACCEPTED") return o;
  await api.post("buyer", `/payments/orders/${o.id}/confirm`, { amount: Number(o.totalAmount), method: "MPESA", transactionReference: mpesaCode(), confirmed: true, paymentDate: new Date().toISOString() });
  if (status === "PAYMENT_SECURED") return o;
  await api.post("farmer", `/payments/orders/${o.id}/confirm-by-farmer`, { confirmed: true });
  return api.get("buyer", `/marketplace/orders/${o.id}`);
}

const farmerMpesa = memo("farmerMpesa", async () => {
  await api.patch("farmer", "/users/me", { mpesaNumber: "0712345678" }, { ok: false });
  return true;
});

/** A paid order the centre has started preparing (for the release sheet). */
async function orderProcessing() {
  await kabodeStock();
  const f = (await me()).farmer;
  const orders = await buyerOrders();
  const mineOrder = (o) => (o.farmerId === f.id || o.farmer?.id === f.id) && o.fulfillmentType !== "request_transport";
  const ready = orders.find((o) => o.status === "READY_FOR_COLLECTION" && mineOrder(o));
  if (ready) return ready;
  const o = orders.find((x) => ["PROCESSING", "READY_TO_PROCESS"].includes(x.status) && mineOrder(x)) ?? (await orderIn("PAYMENT_CONFIRMED_ANY"));
  await api.put("centre", `/marketplace/orders/${o.id}/start-processing`, {}, { ok: false });
  await api.put("centre", `/marketplace/orders/${o.id}/ready-for-collection`, {}, { ok: false });
  return api.get("buyer", `/marketplace/orders/${o.id}`);
}

/** A paid, confirmed order waiting at the centre (Start preparing). */
async function orderToPrepare() {
  const f = (await me()).farmer;
  const found = (await buyerOrders()).find((o) => ["READY_TO_PROCESS", "PAYMENT_CONFIRMED"].includes(o.status) && (o.farmerId === f.id || o.farmer?.id === f.id));
  return found ?? orderIn("PAYMENT_CONFIRMED_ANY");
}

/** An order released at the centre, waiting for the buyer with the pickup code. */
async function orderReleased() {
  await kabodeStock();
  const f = (await me()).farmer;
  const mineOrder = (o) => (o.farmerId === f.id || o.farmer?.id === f.id) && o.fulfillmentType !== "request_transport";
  const orders = await buyerOrders();
  const released = orders.find((o) => o.status === "RELEASED" && mineOrder(o));
  if (released) return released;
  const o = await orderProcessing();
  const full = await api.get("buyer", `/marketplace/orders/${o.id}`);
  const variety = String(full.variety ?? full.listing?.variety ?? "").toUpperCase();
  const c = await centre();
  const batches = list(await api.get("centre", `/aggregation/inventory/batches?centerId=${c.id}`)).filter((b) => Number(b.availableQuantity ?? b.quantity) >= Number(full.quantity));
  const b = batches.find((x) => String(x.variety).toUpperCase() === variety) ?? batches[0];
  if (b) {
    await api.post("centre", "/aggregation/stock-out", { centerId: c.id, batchId: b.batchId ?? b.id, quantity: Number(full.quantity), orderId: o.id, dispatchType: "ORDER", finalDispatch: true }, { ok: false });
  }
  return api.get("buyer", `/marketplace/orders/${o.id}`);
}

/** A paid "Deliver to me" order the centre made ready for a driver: a job transporters can take. */
const deliveryJob = memo("deliveryJob", async () => {
  const open = list(await api.get("transporter", "/transport/requests?limit=100")).filter((r) => /PENDING|OPEN|REQUESTED/i.test(String(r.status)));
  if (open.length) return open[0];
  await kabodeStock();
  const o = await newOrder(15, { fulfillmentType: "request_transport", deliveryAddress: "Mwangi Foods, Industrial Area, Nairobi", deliveryCounty: "Nairobi", notes: "Gate B, ask for the store keeper" });
  await api.put("farmer", `/marketplace/orders/${o.id}/status`, { status: "ORDER_ACCEPTED" });
  await api.post("buyer", `/payments/orders/${o.id}/confirm`, { amount: Number(o.totalAmount), method: "MPESA", transactionReference: mpesaCode(), confirmed: true, paymentDate: new Date().toISOString() });
  await api.post("farmer", `/payments/orders/${o.id}/confirm-by-farmer`, { confirmed: true });
  await api.put("centre", `/marketplace/orders/${o.id}/start-processing`, {}, { ok: false });
  await api.put("centre", `/marketplace/orders/${o.id}/ready-for-collection`, {}, { ok: false });
  return o;
});

const openTrip = memo("openTrip", async () => {
  const c = await centre();
  const all = list(await api.get("transporter", "/transport/pickup-schedules?limit=100"));
  const today = nairobiDate(0);
  let s = all.find((x) => ["PUBLISHED", "OPEN"].includes(String(x.status)) && String(x.scheduledDate).slice(0, 10) > today);
  if (!s) {
    s = await api.post("transporter", "/transport/pickup-schedules", {
      aggregationCenterId: c.id, route: "Kangundo – Tala – Kivaani", scheduledDate: nairobiDate(2), scheduledTime: "09:00",
      totalCapacity: 1000, pricePerKg: 2, vehicleType: "Lorry", vehicleId: "KDA 123B", driverName: "James Omondi", publish: true,
    });
    if (String(s.status) === "DRAFT") await api.put("transporter", `/transport/pickup-schedules/${s.id}/publish`, {}, { ok: false });
  }
  return s;
});

const tripBooking = memo("tripBooking", async () => {
  const s = await openTrip();
  const mine = list(await api.get("farmer", "/transport/pickup-slots/bookings"));
  const existing = mine.find((b) => (b.scheduleId ?? b.slot?.scheduleId ?? b.slot?.schedule?.id) === s.id && !/CANCEL/i.test(b.status));
  if (existing) return existing;
  return api.post("farmer", `/transport/pickup-schedules/${s.id}/book`, { quantity: 150, location: "Kivaani, near the church", contactPhone: "+254712345678", variety: "KABODE" }, { ok: false });
});

/** Nairobi "HH:MM", `minutes` from now. */
function nairobiTime(minutes = 0) {
  return new Date(Date.now() + minutes * 60000 + 3 * 3600000).toISOString().slice(11, 16);
}

/**
 * A booking of the farmer's on a trip that has started (the "My produce was
 * collected" button shows only from the pickup time). A trip cannot be made in
 * the past, so this makes one starting in 2 minutes and waits for it.
 */
const duePickup = memo("duePickup", async () => {
  const today = nairobiDate(0);
  const now = nairobiTime(0);
  const mine = list(await api.get("farmer", "/transport/pickup-slots/bookings"));
  const soon = mine.find((b) => b.slot?.startTime && new Date(b.slot.startTime) > new Date() && new Date(b.slot.startTime) - new Date() < 5 * 60000 && !b.pickupConfirmed);
  if (soon) await new Promise((r) => setTimeout(r, new Date(soon.slot.startTime) - new Date() + 5000));
  const due = mine.find((b) => {
    const start = b.slot?.startTime ? new Date(b.slot.startTime) : null;
    return start && start <= new Date() && nairobiDate(0) === new Date(start.getTime() + 3 * 3600000).toISOString().slice(0, 10) && !b.pickupConfirmed && !/CANCEL/i.test(String(b.status));
  });
  if (due) return due;
  const c = await centre();
  const at = nairobiTime(2);
  if (at < now) return null; // around midnight: skip
  const s = await api.post("transporter", "/transport/pickup-schedules", {
    aggregationCenterId: c.id, route: "Kangundo – Kivaani", scheduledDate: today, scheduledTime: at,
    totalCapacity: 500, pricePerKg: 2, vehicleType: "Pickup", vehicleId: "KCB 456C", driverName: "James Omondi", publish: true,
  }, { ok: false });
  if (s?.error) return null;
  if (String(s.status) === "DRAFT") await api.put("transporter", `/transport/pickup-schedules/${s.id}/publish`, {}, { ok: false });
  const b = await api.post("farmer", `/transport/pickup-schedules/${s.id}/book`, { quantity: 80, location: "Kivaani, near the church", contactPhone: "+254712345678", variety: "KABODE" }, { ok: false });
  if (b?.error) return null;
  console.log("  (waiting for today's pickup trip to start…)");
  await new Promise((r) => setTimeout(r, 150_000));
  return b;
});

/** A pickup the farmer confirmed as collected (it has a receipt). */
const collectedPickup = memo("collectedPickup", async () => {
  const mine = list(await api.get("farmer", "/transport/pickup-slots/bookings"));
  const done = mine.find((b) => b.pickupConfirmed || /COLLECT/i.test(String(b.status)));
  if (done) return done;
  const due = await duePickup();
  if (!due) return null;
  D.duePickup = undefined;
  return api.post("farmer", `/transport/pickup-slots/bookings/${due.id}/confirm`, { variety: "KABODE", qualityGrade: "B", notes: "Sorted roots" }, { ok: false });
});

const openRequest = memo("openRequest", async () => {
  const b = (await me()).buyer;
  const mine = list(await api.get("buyer", `/marketplace/sourcing-requests?buyerId=${b.id}&limit=100`));
  const open = mine.find((r) => ["OPEN", "URGENT"].includes(String(r.status)) && new Date(r.deliveryDate) > new Date());
  if (open) return open;
  return api.post("buyer", "/marketplace/sourcing-requests", {
    productType: "FRESH_ROOTS", variety: "KABODE", quantity: 300, qualityGrade: "B", deliveryDate: nairobiDate(7),
    deliveryLocation: "Mwangi Foods, Industrial Area, Nairobi", pricePerUnit: 44, unit: "kg", priceUnit: "kg", publishImmediately: true,
    description: "Sorted roots, not washed.",
  });
});

const requestWithOffer = memo("requestWithOffer", async () => {
  const r = await openRequest();
  const full = await api.get("buyer", `/marketplace/sourcing-requests/${r.id}`);
  if (!(full.offers ?? []).length) {
    await api.post("farmer", `/marketplace/sourcing-requests/${r.id}/offers`, { quantityUnit: "kg", quantity: 150, pricePerKg: 43, qualityGrade: "B", deliveryDate: nairobiDate(5), notes: "Sorted, ready this week." }, { ok: false });
  }
  return r;
});

const openRfq = memo("openRfq", async () => {
  const mine = list(await api.get("buyer", "/marketplace/rfqs?mine=true&limit=100"));
  let r = mine.find((x) => String(x.status) === "PUBLISHED" && new Date(x.closesAt ?? x.quoteDeadline) > new Date());
  if (!r) {
    r = await api.post("buyer", "/marketplace/rfqs", {
      variety: "KABODE", quantityKg: 2000, neededBy: nairobiDate(14), closesAt: nairobiDate(7), qualityGrade: "A", county: "Machakos",
      deliveryPlace: "Mwangi Foods, Industrial Area, Nairobi", targetPricePerKg: 42, title: "Kabode grade A for processing",
      description: "Roots 200–500 g, sorted, no cuts.", productType: "FRESH_ROOTS",
    });
    const form = new FormData();
    form.append("file", new Blob([samplePdf()], { type: "application/pdf" }), "Kabode-specification.pdf");
    await api.post("buyer", `/marketplace/rfqs/${r.id}/documents`, form, { ok: false });
    await api.put("buyer", `/marketplace/rfqs/${r.id}/publish`, {}, { ok: false });
  }
  return r;
});

const offerToFarmer = memo("offerToFarmer", async () => {
  const f = (await me()).farmer;
  const all = list(await api.get("farmer", "/marketplace/negotiations?limit=100"));
  const open = all.find((n) => /PENDING|OPEN|COUNTER/i.test(String(n.status)) && String(n.lastOfferBy ?? n.currentOfferBy ?? "").toUpperCase() !== "FARMER");
  if (open) return open;
  const l = await activeListing();
  return api.post("buyer", "/marketplace/negotiations", { listingId: l.id, proposedPrice: Number(l.pricePerKg) - 2, proposedQuantity: 50, message: "Can you do this price for 50 kg?" }, { ok: false });
});

const adviceForFarmer = memo("advice", async () => {
  const mine = list(await api.get("farmer", "/advisories/mine?limit=5"));
  if (mine.length) return mine[0];
  const f = (await me()).farmer;
  return api.post("officer", "/analytics/advisories", {
    title: "Keep roots in the shade", type: "STORAGE", targetAudience: "individual", targetValue: f.id,
    content: "Rain is coming this week. Keep harvested roots in the shade and deliver them to the centre within 2 days.",
  }, { ok: false });
});

const returnedListing = memo("returnedListing", async () => {
  const mine = await farmerListings();
  const ret = mine.find((x) => /REVISION|RETURNED|REJECTED/i.test(String(x.status)));
  if (ret) return ret;
  const l = await api.post("farmer", "/marketplace/listings", {
    variety: "SPK004", quantity: 120, pricePerKg: 55, qualityGrade: "A", harvestDate: new Date().toISOString(),
    location: "Kangundo", county: "Machakos", productType: "FRESH_ROOTS", aggregationCenterId: (await centre())?.id,
  });
  await api.post("lead", `/marketplace/listings/${l.id}/reject`, { reasons: ["PRICE_TOO_HIGH"], reason: "Price is too high. Buyers pay about KSh 45 today." }, { ok: false });
  return l;
});

const pendingListing = memo("pendingListing", async () => {
  const mine = await farmerListings();
  const p = mine.find((x) => /PENDING/i.test(String(x.status)));
  if (p) return p;
  return api.post("farmer", "/marketplace/listings", {
    variety: "KABODE", quantity: 200, pricePerKg: 40, qualityGrade: "B", harvestDate: new Date().toISOString(),
    location: "Kangundo", county: "Machakos", productType: "FRESH_ROOTS", aggregationCenterId: (await centre())?.id,
  });
});

// ---------------------------------------------------------------- page helpers
const W = (ctx, key, vars) => word(ctx.lang, key, vars);
const R = (ctx, key, opts) => rx(ctx.lang, key, opts);

async function go(page, p) {
  await page.goto(`${BASE}${p}`);
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.locator("[aria-busy=true]").first().waitFor({ state: "detached", timeout: 8_000 }).catch(() => {});
}
const button = (scope, ctx, key, opts) => scope.getByRole("button", { name: R(ctx, key, opts) }).first();
const link = (scope, ctx, key, opts) => scope.getByRole("link", { name: R(ctx, key, opts) }).first();
const text = (scope, ctx, key, opts) => scope.getByText(R(ctx, key, opts)).first();
const dialog = (page) => page.getByRole("dialog").last();
/** A button or a link with the text of `key` (Button can render a link). */
const action = (scope, ctx, key, opts) => scope.getByRole("button", { name: R(ctx, key, opts) }).or(scope.getByRole("link", { name: R(ctx, key, opts) })).first();
/** Phone sheets are shot on a taller phone so the whole sheet fits (still 360 px wide). */
const tall = (page, height = 1180) => page.setViewportSize({ width: 360, height });
const heading = (scope, ctx, key) => scope.getByRole("heading", { name: R(ctx, key) }).first();
/** The nearest card-like box around an element (for crops). */
const card = (loc) => loc.locator("xpath=ancestor-or-self::*[self::article or self::section or self::li or contains(@class,'rounded-xl')][1]");
async function closeDialogs(page) {
  for (let i = 0; i < 3; i++) {
    if (!(await page.getByRole("dialog").count())) return;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
}
const phone = (role, run) => ({ viewport: "phone", role, run });
const desk = (role, run) => ({ viewport: "desk", role, run });
const guest = (run) => ({ viewport: "phone", role: null, run });

// ---------------------------------------------------------------- recipes
const recipes = {
  // ---- account
  login: guest(async (page, ctx) => {
    await go(page, "/login");
    return {
      crop: [page.locator("main")],
      fixed: true,
      marks: [
        [1, page.locator("input[autocomplete=username]")],
        [2, page.locator("input[autocomplete=current-password]")],
        [3, button(page, ctx, "auth.login.submit")],
        [4, link(page, ctx, "auth.login.forgot")],
        [5, link(page, ctx, "auth.login.howToJoin")],
      ],
    };
  }),
  "how-to-join": guest(async (page, ctx) => {
    await go(page, "/register");
    return { crop: [heading(page, ctx, "auth.join.title"), page.locator("#join-buyers").locator("xpath=..")], marks: [[1, page.locator("#join-farmers").locator("xpath=..")], [2, page.locator("#join-buyers").locator("xpath=..")]] };
  }),
  "forgot-password": guest(async (page, ctx) => {
    await go(page, "/forgot-password");
    const box = page.locator("main input").first();
    return { crop: [heading(page, ctx, "auth.forgot.title"), button(page, ctx, "auth.forgot.send")], marks: [[1, box], [2, button(page, ctx, "auth.forgot.send")]] };
  }),
  "language-switch": phone("farmer", async (page) => {
    await go(page, "/dashboard/farmer/home");
    const sw = page.locator("header button[lang=sw]").first().locator("xpath=..");
    return { crop: [page.locator("header").first()], fixed: true, marks: [[1, sw]] };
  }),
  profile: phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/profile");
    const name = page.locator("main input").first();
    return {
      crop: [heading(page, ctx, "auth.profile.title"), text(page, ctx, "auth.profile.moreTitle")],
      marks: [[1, card(name)], [2, page.locator("main").getByText(R(ctx, "common.language.label", { exact: true })).first()], [3, text(page.locator("main"), ctx, "auth.profile.moreTitle")]],
    };
  }),
  "more-help": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/more");
    const guides = link(page, ctx, "common.help.guides");
    const dial = page.getByRole("link", { name: /789/ }).first();
    return { crop: [page.locator("#more-help").locator("xpath=..")], marks: [[1, guides], [2, dial]] };
  }),
  "help-centre": phone("farmer", async (page) => {
    await go(page, "/dashboard/help");
    return { crop: [page.locator(".help-head"), page.locator(".help-cat").first()], marks: [[1, page.locator(".help-search-box")], [2, page.locator(".help-cat").first()]] };
  }),
  offline: phone("farmer", async (page) => {
    await go(page, "/dashboard/farmer/home");
    await page.context().setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await page.waitForTimeout(800);
    const strip = page.locator("[role=status], [role=alert]").filter({ hasText: /offline|mtandao/i }).first();
    return { crop: [page.locator("body")], fixed: true, full: true, marks: [[1, strip]], after: () => page.context().setOffline(false) };
  }),

  // ---- farmer
  "f-home": phone("farmer", async (page, ctx) => {
    await orderIn("PAYMENT_SECURED");
    await go(page, "/dashboard/farmer/home");
    const needs = heading(page, ctx, "farmer.home.needsYou");
    const firstCard = needs.locator("xpath=following::*[self::article or self::li or contains(@class,'rounded-xl')][1]");
    const big = firstCard.getByRole("button").first().or(firstCard.getByRole("link").first());
    return { crop: [page.locator("main h1").first(), firstCard], pad: 16, marks: [[1, needs], [2, big]] };
  }),
  "f-home-paid": phone("farmer", async (page, ctx) => {
    await orderIn("PAYMENT_SECURED");
    await go(page, "/dashboard/farmer/home");
    const yes = button(page, ctx, "farmer.payment.yesReceived");
    const c = card(yes);
    return { crop: [c], marks: [[1, yes], [2, c.getByRole("button", { name: R(ctx, "farmer.payment.notReceived") })]] };
  }),
  "f-mpesa": phone("farmer", async (page, ctx) => {
    await tall(page);
    // The card shows only while the farmer has no M-Pesa number: clear it for the picture, put it back after.
    await api.patch("farmer", "/users/me", { mpesaNumber: null }, { ok: false });
    await go(page, "/dashboard/farmer/home");
    const add = button(page, ctx, "farmer.home.mpesaAction");
    if (!(await add.count())) throw new Error("Home has no Add M-Pesa number card (the farmer already has a number)");
    await add.click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return {
      crop: [d], within: d, fixed: true, marks: [[1, d.locator("input").first()], [2, button(d, ctx, "farmer.mpesa.save")]],
      after: async () => {
        await closeDialogs(page);
        await api.patch("farmer", "/users/me", { mpesaNumber: "0712345678" }, { ok: false });
      },
    };
  }),
  "f-orders": phone("farmer", async (page, ctx) => {
    await orderIn("ORDER_PLACED");
    await go(page, "/dashboard/farmer/orders");
    const filters = page.getByRole("group", { name: R(ctx, "farmer.orders.filterLabel") }).first();
    const search = page.getByRole("searchbox").first();
    const first = page.locator("main a[href*='/dashboard/farmer/orders/']").first();
    return { crop: [filters, search, first], marks: [[1, filters], [2, search], [3, first]] };
  }),
  "f-order-new": phone("farmer", async (page, ctx) => {
    const o = await orderIn("ORDER_PLACED");
    await go(page, `/dashboard/farmer/orders/${o.id}`);
    const accept = button(page, ctx, "farmer.order.accept");
    const total = text(page, ctx, "farmer.order.total", { exact: true });
    return { crop: [total, accept, button(page, ctx, "farmer.order.decline")], fixed: true, full: true, marks: [[1, total.locator("xpath=..")], [2, accept], [3, button(page, ctx, "farmer.order.decline")]] };
  }),
  "f-order-decline": phone("farmer", async (page, ctx) => {
    await tall(page);
    const o = await orderIn("ORDER_PLACED");
    await go(page, `/dashboard/farmer/orders/${o.id}`);
    await button(page, ctx, "farmer.order.decline").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const reasons = d.getByRole("group").first().or(d.locator("fieldset").first());
    return { crop: [d], within: d, fixed: true, marks: [[1, reasons], [2, button(d, ctx, "farmer.order.declineConfirm")]], after: () => closeDialogs(page) };
  }),
  "f-order-accepted": phone("farmer", async (page, ctx) => {
    const o = await orderIn("ORDER_ACCEPTED");
    await go(page, `/dashboard/farmer/orders/${o.id}`);
    const status = page.locator("main").getByText(R(ctx, "status.farmerOrder.ORDER_ACCEPTED")).first();
    const progress = text(page, ctx, "farmer.order.progress").locator("xpath=..");
    return { crop: [status, progress], marks: [[1, status], [2, progress]] };
  }),
  "f-order-paid": phone("farmer", async (page, ctx) => {
    const o = await orderIn("PAYMENT_SECURED");
    const full = await api.get("farmer", `/marketplace/orders/${o.id}`);
    await tall(page, 1100);
    const ref = full.payment?.transactionReference ?? full.payments?.[0]?.transactionReference ?? "";
    await go(page, `/dashboard/farmer/orders/${o.id}`);
    void ref;
    const code = page.locator("main").getByText(R(ctx, "status.farmerOrder.PAYMENT_SECURED")).first();
    const yes = button(page, ctx, "farmer.payment.yesReceived");
    const no = button(page, ctx, "farmer.payment.notReceived");
    return { crop: [code, yes, no], fixed: true, full: true, marks: [[1, code], [2, yes], [3, no]] };
  }),
  "f-pay-confirm": phone("farmer", async (page, ctx) => {
    await tall(page);
    const o = await orderIn("PAYMENT_SECURED");
    await go(page, `/dashboard/farmer/orders/${o.id}`);
    await button(page, ctx, "farmer.payment.yesReceived").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.locator("p").filter({ hasText: /[A-Z0-9]{8,}|KSh/ }).first()], [2, d.getByRole("button", { name: R(ctx, "farmer.payment.confirmButton") }).last()]], after: () => closeDialogs(page) };
  }),
  "f-pay-not-received": phone("farmer", async (page, ctx) => {
    await tall(page);
    const o = await orderIn("PAYMENT_SECURED");
    await go(page, `/dashboard/farmer/orders/${o.id}`);
    await button(page, ctx, "farmer.payment.notReceived").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.locator("textarea").first()], [2, button(d, ctx, "farmer.payment.notButton")]], after: () => closeDialogs(page) };
  }),
  "f-payments": phone("farmer", async (page) => {
    await go(page, "/dashboard/farmer/payments");
    const first = page.locator("main li, main tbody tr").first();
    return { crop: [page.locator("main h1, main [data-slot=page-header]").first(), first], marks: [[1, first]] };
  }),
  "f-sell": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/sell");
    const sell = action(page, ctx, "farmer.sell.sellButton");
    const mine = heading(page, ctx, "farmer.sell.myProduceTitle");
    return { crop: [sell, mine], marks: [[1, sell], [2, mine]] };
  }),
  "f-sell-what": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/sell/new");
    const type = heading(page, ctx, "farmer.sellMore.steps.variety");
    const typeGroup = page.getByRole("group", { name: R(ctx, "farmer.sellMore.productType") });
    await typeGroup.getByRole("radio").first().check({ force: true });
    const varieties = page.getByRole("group", { name: R(ctx, "farmer.sellForm.steps.variety") });
    await varieties.getByRole("radio", { name: /Kabode/ }).check({ force: true });
    const next = button(page, ctx, "farmer.sellForm.next", { exact: true });
    return { crop: [type, next], marks: [[1, typeGroup], [2, varieties], [3, next]] };
  }),
  "f-sell-grade": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/sell/new");
    const next = () => button(page, ctx, "farmer.sellForm.next", { exact: true }).click();
    await page.getByRole("group", { name: R(ctx, "farmer.sellMore.productType") }).getByRole("radio").first().check({ force: true });
    await page.getByRole("group", { name: R(ctx, "farmer.sellForm.steps.variety") }).getByRole("radio", { name: /Kabode/ }).check({ force: true });
    await next();
    await page.locator("main input").first().fill("200");
    await next();
    const centreGrade = page.getByRole("radio", { name: R(ctx, "farmer.sellForm.grades.CENTRE") }).first();
    await centreGrade.check({ force: true });
    const price = page.getByLabel(R(ctx, "farmer.sellForm.priceLabel")).first();
    await price.fill("40");
    return { crop: [heading(page, ctx, "farmer.sellForm.steps.price"), price.locator("xpath=../..")], pad: 20, marks: [[1, centreGrade], [2, price]] };
  }),
  "f-sell-dates": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/sell/new");
    const next = () => button(page, ctx, "farmer.sellForm.next", { exact: true }).click();
    await page.getByRole("group", { name: R(ctx, "farmer.sellMore.productType") }).getByRole("radio").first().check({ force: true });
    await page.getByRole("group", { name: R(ctx, "farmer.sellForm.steps.variety") }).getByRole("radio", { name: /Kabode/ }).check({ force: true });
    await next();
    await page.locator("main input").first().fill("200");
    await next();
    await page.getByRole("radio", { name: /Grade B|Daraja B/ }).first().check({ force: true });
    await page.getByLabel(R(ctx, "farmer.sellForm.priceLabel")).first().fill("40");
    await next();
    const harvested = page.getByLabel(R(ctx, "farmer.sellMore.harvestedLabel")).first();
    await harvested.fill(nairobiDate(-1));
    const ready = page.getByLabel(R(ctx, "farmer.sellMore.readyLabel")).first();
    return { crop: [heading(page, ctx, "farmer.sellMore.steps.ready"), ready.locator("xpath=../..")], pad: 20, marks: [[1, harvested], [2, ready]] };
  }),
  "f-sell-check": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/sell/new");
    const next = () => button(page, ctx, "farmer.sellForm.next", { exact: true }).click();
    await page.getByRole("group", { name: R(ctx, "farmer.sellMore.productType") }).getByRole("radio").first().check({ force: true });
    await page.getByRole("group", { name: R(ctx, "farmer.sellForm.steps.variety") }).getByRole("radio", { name: /Kabode/ }).check({ force: true });
    await next();
    await page.locator("main input").first().fill("200");
    await next();
    await page.getByRole("radio", { name: /Grade B|Daraja B/ }).first().check({ force: true });
    await page.getByLabel(R(ctx, "farmer.sellForm.priceLabel")).first().fill("40");
    await next();
    await page.getByLabel(R(ctx, "farmer.sellMore.harvestedLabel")).first().fill(nairobiDate(-1));
    await next();
    await page.waitForTimeout(800);
    await page.getByRole("radio", { name: /Kangundo Aggregation Cent/ }).first().check({ force: true }).catch(() => {});
    await next();
    const review = text(page, ctx, "farmer.sellForm.reviewTitle");
    const submit = button(page, ctx, "farmer.sellForm.submit");
    return { crop: [review, submit], marks: [[1, card(review)], [2, submit]] };
  }),
  "f-ready-to-sell": phone("farmer", async (page) => {
    await readyToSell();
    await go(page, "/dashboard/farmer/home");
    const yes = page.getByRole("button", { name: /^(Yes, sell|Ndiyo, uza)/i }).first();
    if (!(await yes.count())) throw new Error("no 'Sell at KSh …?' card on Home (needs the audit-3 Ready to sell screen and produce a centre weighed for this farmer)");
    const c = card(yes);
    return { crop: [c], marks: [[1, c.getByRole("heading").first()], [2, yes], [3, c.getByRole("button", { name: /^(Change price|Badilisha bei)$/i }).first()]] };
  }),
  "f-my-produce": phone("farmer", async (page, ctx) => {
    await activeListing();
    await go(page, "/dashboard/farmer/sell");
    const search = page.getByLabel(R(ctx, "farmer.produce.searchLabel")).first();
    await search.scrollIntoViewIfNeeded();
    const filters = page.getByRole("group", { name: R(ctx, "farmer.produce.filterLabel") }).first().or(page.getByRole("tablist", { name: R(ctx, "farmer.produce.filterLabel") }).first());
    const item = page.getByRole("button", { name: R(ctx, "farmer.produce.edit") }).first();
    return { crop: [search, filters, card(item)], marks: [[1, search], [2, filters], [3, card(item)]] };
  }),
  "f-returned": phone("farmer", async (page, ctx) => {
    await returnedListing();
    await go(page, "/dashboard/farmer/sell");
    const says = page.getByText(R(ctx, "farmer.sell.returnedReason")).first();
    await says.scrollIntoViewIfNeeded();
    const fix = button(page, ctx, "farmer.sell.fixAndSend");
    return { crop: [card(fix)], marks: [[1, says], [2, fix]] };
  }),
  "f-pickups": phone("farmer", async (page, ctx) => {
    await openTrip();
    await tripBooking();
    await go(page, "/dashboard/farmer/pickup-schedules");
    const mine = heading(page, ctx, "farmer.pickups.mineTitle");
    const book = button(page, ctx, "farmer.pickups.book");
    return { crop: [mine, card(book)], marks: [[1, mine], [2, book]] };
  }),
  "f-pickup-book": phone("farmer", async (page, ctx) => {
    await tall(page);
    await openTrip();
    await go(page, "/dashboard/farmer/pickup-schedules");
    await button(page, ctx, "farmer.pickups.book").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return {
      crop: [d], within: d, fixed: true,
      marks: [[1, d.getByLabel(R(ctx, "farmer.pickups.form.kgLabel")).first()], [2, d.getByLabel(R(ctx, "farmer.pickups.form.placeLabel")).first()], [3, button(d, ctx, "farmer.pickups.form.submit")]],
      after: () => closeDialogs(page),
    };
  }),
  "f-pickup-collected": phone("farmer", async (page, ctx) => {
    await duePickup();
    await tall(page);
    await go(page, "/dashboard/farmer/pickup-schedules");
    const b = button(page, ctx, "farmer.pickupMore.collected");
    if (!(await b.count())) throw new Error("no booking on its pickup day (the button shows only from the pickup time)");
    await b.click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const groups = d.getByRole("group");
    return { crop: [d], within: d, fixed: true, marks: [[1, groups.first()], [2, groups.nth(1)], [3, button(d, ctx, "farmer.pickupMore.collectedConfirm")]], after: () => closeDialogs(page) };
  }),
  "f-pickup-receipt": phone("farmer", async (page, ctx) => {
    await collectedPickup();
    await tall(page);
    await go(page, "/dashboard/farmer/pickup-schedules");
    const r = button(page, ctx, "farmer.pickupMore.receipt", { exact: true });
    if (!(await r.count())) throw new Error("no collected pickup with a receipt for this farmer");
    await r.click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(800);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.getByText(R(ctx, "farmer.pickupMore.batch", { exact: true })).first().locator("xpath=..")], [2, d.locator("svg, canvas, img").last()]], after: () => closeDialogs(page) };
  }),
  "f-requests": phone("farmer", async (page, ctx) => {
    await openRequest();
    await go(page, "/dashboard/farmer/sell");
    const region = page.getByRole("region", { name: R(ctx, "farmer.a3.looking.title") });
    const send = region.getByRole("button", { name: R(ctx, "farmer.a3.looking.sendPrice") }).first();
    const item = send.locator("xpath=ancestor::article[1]");
    return { crop: [item], marks: [[1, item], [2, send]] };
  }),
  "f-request-price": phone("farmer", async (page, ctx) => {
    await tall(page);
    await openRequest();
    await go(page, "/dashboard/farmer/sell");
    await page.getByRole("region", { name: R(ctx, "farmer.a3.looking.title") }).getByRole("button", { name: R(ctx, "farmer.a3.looking.sendPrice") }).last().click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const inputs = d.locator("input[inputmode], input[type=number]");
    return { crop: [d], within: d, fixed: true, marks: [[1, inputs.first()], [2, inputs.nth(1)], [3, d.getByRole("button").filter({ hasText: /send|tuma|offer|ofa/i }).last()]], after: () => closeDialogs(page) };
  }),
  "f-rfq": phone("farmer", async (page, ctx) => {
    const r = await openRfq();
    await go(page, `/dashboard/farmer/rfqs/${r.id}`);
    const closes = page.getByText(R(ctx, "farmer.rfq.closes")).first();
    const docs = page.getByRole("region", { name: R(ctx, "farmer.rfq.docsTitle") }).first();
    return { crop: [closes, docs], marks: [[1, closes], [2, docs]] };
  }),
  "f-offer": phone("farmer", async (page, ctx) => {
    const n = await offerToFarmer();
    if (!n?.id) throw new Error("could not make a price offer");
    await go(page, `/dashboard/farmer/negotiations/${n.id}`);
    const accept = button(page, ctx, "farmer.offers.accept");
    const price = page.locator("main").getByText(/KSh/).first();
    return { crop: [price, accept, button(page, ctx, "farmer.offers.decline", { exact: true })], fixed: true, full: true, marks: [[1, price], [2, accept], [3, button(page, ctx, "farmer.offers.counter")], [4, button(page, ctx, "farmer.offers.decline", { exact: true })]] };
  }),
  "f-sales": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/sales");
    const month = text(page, ctx, "farmer.sales.thisMonth", { exact: true });
    const measure = page.getByRole("group").first().or(page.getByRole("button", { name: R(ctx, "farmer.sales.measureKg") }).first());
    return { crop: [card(month), measure], marks: [[1, card(month)], [2, measure]] };
  }),
  "f-inputs": phone("farmer", async (page, ctx) => {
    await go(page, "/dashboard/farmer/inputs");
    const order = button(page, ctx, "farmer.inputs.order", { exact: true });
    return { crop: [card(order)], marks: [[1, card(order)], [2, order]] };
  }),
  "f-input-order": phone("farmer", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/farmer/inputs");
    await button(page, ctx, "farmer.inputs.order", { exact: true }).click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return {
      crop: [d], within: d, fixed: true,
      marks: [[1, d.getByRole("textbox").first()], [2, d.getByRole("group", { name: R(ctx, "farmer.inputs.form.deliveryLabel") })], [3, button(d, ctx, "farmer.inputs.form.submit")]],
      after: () => closeDialogs(page),
    };
  }),
  "f-advice": phone("farmer", async (page) => {
    await adviceForFarmer();
    await go(page, "/dashboard/farmer/advice");
    const first = page.locator("main li, main article").filter({ hasText: /\w{20,}|shade|kivuli/i }).first();
    return { crop: [first], marks: [[1, first]] };
  }),

  // ---- lead farmer
  "l-home": phone("lead", async (page, ctx) => {
    await pendingListing();
    await go(page, "/dashboard/farmer/home");
    const check = link(page, ctx, "farmer.home.approvalsAction").or(button(page, ctx, "farmer.home.approvalsAction"));
    const c = card(check.first());
    return { crop: [c], marks: [[1, c.locator("h2, h3, p").first()], [2, check.first()]] };
  }),
  "l-approvals": phone("lead", async (page, ctx) => {
    await pendingListing();
    await go(page, "/dashboard/lead-farmer");
    const tab = page.getByRole("tab").first();
    const approve = button(page, ctx, "farmer.approvals.approve", { exact: true });
    const market = page.getByText(/Market:|No market price|Soko:|bei ya soko/i).first();
    return { crop: [tab, card(approve)], marks: [[1, tab], [2, market], [3, approve], [4, button(page, ctx, "farmer.approvals.return")]] };
  }),
  "l-approve": phone("lead", async (page, ctx) => {
    await tall(page);
    await pendingListing();
    await go(page, "/dashboard/lead-farmer");
    await button(page, ctx, "farmer.approvals.approve", { exact: true }).click();
    const d = page.getByRole("group").filter({ hasText: R(ctx, "farmer.approvals.approveConfirmTitle") }).first();
    await d.waitFor();
    await page.waitForTimeout(300);
    return { crop: [card(d)], marks: [[1, d.locator("p").nth(1)], [2, button(d, ctx, "farmer.approvals.approveYes")]], after: () => page.reload() };
  }),
  "l-return": phone("lead", async (page, ctx) => {
    await tall(page);
    await pendingListing();
    await go(page, "/dashboard/lead-farmer");
    await button(page, ctx, "farmer.approvals.return").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.locator("fieldset, [role=group]").first()], [2, d.locator("textarea").first()], [3, button(d, ctx, "farmer.approvals.returnSend")]], after: () => closeDialogs(page) };
  }),

  // ---- buyer
  "b-buy": phone("buyer", async (page, ctx) => {
    await activeListing();
    await go(page, "/dashboard/buyer/marketplace");
    const search = page.locator("main input[type=search]").first();
    const filters = button(page, ctx, "buyer.buy.filters");
    const order = button(page, ctx, "buyer.buy.orderFrom");
    const offer = page.getByRole("button", { name: /Offer a price|Toa bei/i }).first();
    return { crop: [search, card(order)], marks: [[1, search], [2, filters], [3, order], [4, offer]] };
  }),
  "b-filters": phone("buyer", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/buyer/marketplace");
    await button(page, ctx, "buyer.buy.filters").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.getByText(R(ctx, "buyer.buy.filtersSheet.variety", { exact: true })).first()], [2, d.getByText(R(ctx, "buyer.buy.filtersSheet.sort", { exact: true })).first()], [3, d.getByRole("button", { name: /Show|Onyesha/i }).last()]], after: () => closeDialogs(page) };
  }),
  "b-order": phone("buyer", async (page, ctx) => {
    await tall(page);
    await activeListing();
    await go(page, "/dashboard/buyer/marketplace");
    await button(page, ctx, "buyer.buy.orderFrom").click();
    const d = dialog(page);
    await d.waitFor();
    await d.getByLabel(R(ctx, "buyer.orderSheet.quantity")).first().fill("20");
    await page.waitForTimeout(300);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.getByLabel(R(ctx, "buyer.orderSheet.quantity")).first()], [2, d.getByRole("group").first()], [3, button(d, ctx, "buyer.orderSheet.submit")]], after: () => closeDialogs(page) };
  }),
  "b-orders": phone("buyer", async (page) => {
    await go(page, "/dashboard/buyer/orders");
    const groups = page.getByRole("tablist").first().or(page.getByRole("group").first());
    const first = page.locator("main a[href*='/dashboard/buyer/orders/']").first();
    return { crop: [groups, first], marks: [[1, groups], [2, first]] };
  }),
  "b-order-pay": phone("buyer", async (page) => {
    const o = await orderIn("ORDER_ACCEPTED");
    await go(page, `/dashboard/buyer/orders/${o.id}`);
    const pay = page.getByRole("button", { name: /^(Pay|Lipa) KSh/i }).first();
    const status = page.locator("#order-now, main section").first().locator("p, span").filter({ hasText: /pay|lipa/i }).first();
    return { crop: [status, pay], fixed: true, full: true, marks: [[1, status], [2, pay]] };
  }),
  "b-pay": phone("buyer", async (page, ctx) => {
    await tall(page);
    await farmerMpesa();
    const o = await orderIn("ORDER_ACCEPTED");
    await go(page, `/dashboard/buyer/orders/${o.id}`);
    await page.getByRole("button", { name: /^(Pay|Lipa) KSh/i }).first().click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const code = d.getByLabel(R(ctx, "buyer.pay.mpesaCode")).first();
    await code.fill("SKX7Y2QW1P");
    return {
      crop: [d], within: d, fixed: true,
      marks: [[1, d.getByRole("region").first()], [2, d.getByRole("group").first()], [3, code], [4, d.getByRole("button", { name: R(ctx, "buyer.pay.confirm") }).last()]],
      after: () => closeDialogs(page),
    };
  }),
  "b-order-ready": phone("buyer", async (page, ctx) => {
    const o = await orderReleased();
    await go(page, `/dashboard/buyer/orders/${o.id}`);
    const code = page.getByText(R(ctx, "buyer.buyMore.pickupCodeLabel")).first();
    if (!(await code.count())) throw new Error(`order ${o.orderNumber} (${o.status}) shows no pickup code`);
    const collected = page.getByRole("button", { name: /I collected it|Nimechukua/i }).first();
    return { crop: [card(code), collected], fixed: true, full: true, marks: [[1, card(code)], [2, collected]] };
  }),
  "b-track": phone("buyer", async (page) => {
    await deliveryJob();
    await go(page, "/dashboard/buyer/deliveries");
    const first = page.locator("main li, main article").first();
    return { crop: [first], marks: [[1, first]] };
  }),
  "b-offer": phone("buyer", async (page, ctx) => {
    await tall(page);
    await activeListing();
    await go(page, "/dashboard/buyer/marketplace");
    await page.getByRole("button", { name: /Offer a price|Toa bei/i }).first().click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const inputs = d.locator("input");
    await inputs.first().fill("38");
    await inputs.nth(1).fill("100");
    return { crop: [d], within: d, fixed: true, marks: [[1, inputs.first()], [2, inputs.nth(1)], [3, d.getByRole("button").filter({ hasText: /Send|Tuma/i }).last()]], after: () => closeDialogs(page) };
  }),
  "b-requests": phone("buyer", async (page, ctx) => {
    await openRequest();
    await go(page, "/dashboard/buyer/sourcing-requests");
    const create = page.getByRole("link", { name: /New request|Ombi jipya/i }).or(page.getByRole("button", { name: /New request|Ombi jipya/i })).first();
    const first = page.locator("main li, main article").first();
    return { crop: [create, first], marks: [[1, create], [2, first]] };
  }),
  "b-request-new": phone("buyer", async (page) => {
    await tall(page);
    await go(page, "/dashboard/buyer/sourcing-requests");
    await page.getByRole("link", { name: /New request|Ombi jipya/i }).or(page.getByRole("button", { name: /New request|Ombi jipya/i })).first().click();
    await page.waitForTimeout(800);
    const scope = (await page.getByRole("dialog").count()) ? dialog(page) : page.locator("main");
    const what = scope.getByRole("group").first().or(scope.locator("select, [role=combobox]").first());
    const kg = scope.getByLabel(/How many kg|kilo ngapi/i).first();
    const next = scope.getByRole("button", { name: /^(Next|Endelea|Ifuatayo|Mbele)$/i }).last();
    return { crop: [scope], within: (await page.getByRole("dialog").count()) ? scope : undefined, fixed: true, marks: [[1, what], [2, kg], [3, next]], after: () => closeDialogs(page) };
  }),
  "b-request-offers": phone("buyer", async (page, ctx) => {
    const r = await requestWithOffer();
    await go(page, "/dashboard/buyer/sourcing-requests");
    await page.getByRole("button", { name: R(ctx, "buyer.requests.seeOffers") }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    const accept = page.getByRole("button", { name: /Accept offer|Kubali ofa/i }).first();
    if (!(await accept.count())) throw new Error(`no farmer offer on request ${r.requestId ?? r.id}`);
    return { crop: [card(accept)], fixed: (await page.getByRole("dialog").count()) > 0, marks: [[1, card(accept)], [2, accept]], after: () => closeDialogs(page) };
  }),
  "b-payments": phone("buyer", async (page, ctx) => {
    await go(page, "/dashboard/buyer/payments");
    const totals = page.getByText(R(ctx, "buyer.payments.totalConfirmed")).first().locator("xpath=..");
    const first = page.locator("main li, main tbody tr").first();
    return { crop: [totals, first], marks: [[1, totals], [2, first]] };
  }),
  "b-spending": phone("buyer", async (page) => {
    await go(page, "/dashboard/buyer/spending");
    const month = page.locator("main p").filter({ hasText: /^(This month|Mwezi huu)$/ }).first().locator("xpath=..");
    const byVariety = page.getByRole("heading", { name: /variety|aina/i }).first();
    return { crop: [month, byVariety], marks: [[1, month], [2, byVariety]] };
  }),

  // ---- collection centre
  "c-today": phone("centre", async (page, ctx) => {
    await go(page, "/dashboard/aggregation/today");
    const work = page.locator("main").getByRole("region").first();
    const job = work.locator("article").first();
    const btn = job.getByRole("button").filter({ hasText: /\w/ }).last().or(job.getByRole("link").first());
    return { crop: [work.getByRole("heading").first(), job], marks: [[1, work.getByRole("heading").first()], [2, job.getByRole("link").first().or(job.getByRole("button", { name: R(ctx, "ops.aggregation.stockIn.confirmWeight") })).first()]] };
  }),
  "c-stock-in": phone("centre", async (page, ctx) => {
    await go(page, "/dashboard/aggregation/stock-in");
    const rec = button(page, ctx, "ops.aggregation.stockIn.recordWalkIn");
    const toWeigh = page.getByRole("heading", { name: R(ctx, "ops.aggregation.stockIn.toWeigh") }).first();
    return { crop: [rec, toWeigh], marks: [[1, rec], [2, toWeigh]] };
  }),
  "c-walkin": phone("centre", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/aggregation/stock-in");
    await button(page, ctx, "ops.aggregation.stockIn.recordWalkIn").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(500);
    const farmer = d.getByRole("searchbox").first();
    const variety = d.getByRole("combobox").first();
    const weight = d.getByLabel(R(ctx, "ops.aggregation.stockIn.weighedKg")).first();
    return { crop: [d], within: d, fixed: true, marks: [[1, farmer], [2, variety], [3, weight]], after: () => closeDialogs(page) };
  }),
  "c-walkin-saved": phone("centre", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/aggregation/stock-in");
    await button(page, ctx, "ops.aggregation.stockIn.recordWalkIn").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(500);
    await d.getByRole("searchbox").first().fill("John");
    await page.waitForTimeout(1200);
    await d.getByRole("list").getByRole("button").first().click();
    await d.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /Kabode/ }).first().click();
    await d.getByRole("spinbutton").first().fill("50");
    await d.getByRole("group", { name: /Grade|Daraja/ }).getByRole("button").nth(1).click();
    await button(d, ctx, "ops.aggregation.stockIn.save").click();
    const saved = page.getByText(R(ctx, "ops.aggregation.walkIn.savedTitle")).first();
    await saved.waitFor({ timeout: 15_000 });
    const box = dialog(page);
    const code = box.getByText(/[A-Z]{3}-\d{4}-\d{2}|BATCH-/).first();
    return { crop: [box], within: box, fixed: true, marks: [[1, code], [2, button(box, ctx, "ops.aggregation.walkIn.showReceipt")]], after: () => closeDialogs(page) };
  }),
  "c-checklist": phone("centre", async (page, ctx) => {
    await tall(page, 1700);
    await go(page, "/dashboard/aggregation/stock-in");
    await button(page, ctx, "ops.aggregation.stockIn.recordWalkIn").click();
    const d = dialog(page);
    await d.waitFor();
    await button(d, ctx, "ops.aggregation.grading.toggle").click();
    await page.waitForTimeout(500);
    const groups = d.getByRole("group");
    const size = groups.nth(1);
    await size.getByRole("button").nth(2).click();
    await groups.nth(2).getByRole("button").nth(1).click();
    await groups.nth(3).getByRole("button").nth(1).click();
    await page.waitForTimeout(400);
    const use = d.getByRole("button", { name: /Use Grade|Tumia daraja|Tumia Daraja/i }).first();
    return { crop: [size, use], within: d, fixed: true, marks: [[1, [size, groups.nth(3)]], [2, use]], after: () => closeDialogs(page) };
  }),
  "c-orders": phone("centre", async (page, ctx) => {
    await orderToPrepare();
    await go(page, "/dashboard/aggregation/order-processing");
    const filters = page.getByRole("tablist").first().or(page.getByRole("group").first());
    const open = link(page, ctx, "ops.aggregation.orders.open").or(button(page, ctx, "ops.aggregation.orders.open"));
    return { crop: [filters, card(open.first())], marks: [[1, filters], [2, open.first()]] };
  }),
  "c-order": phone("centre", async (page) => {
    const o = await orderToPrepare();
    await go(page, `/dashboard/aggregation/orders/${o.id}`);
    const steps = page.locator("main ol").first();
    const next = page.locator("main").getByRole("button").filter({ hasText: /Start preparing|Anza kuandaa|Ready|Tayari/i }).first();
    return { crop: [steps, next], fixed: true, full: true, marks: [[1, steps], [2, next]] };
  }),
  "c-release": phone("centre", async (page, ctx) => {
    await tall(page);
    const o = await orderProcessing();
    await go(page, `/dashboard/aggregation/orders/${o.id}`);
    await page.locator("main").getByRole("button", { name: R(ctx, "ops.aggregation.orders.handOverBuyerAction") }).first().click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(500);
    return {
      crop: [d], within: d, fixed: true,
      marks: [[1, d.getByText(R(ctx, "ops.aggregation.orders.batch")).first().locator("xpath=..")], [2, d.getByLabel(R(ctx, "ops.aggregation.orders.releaseQty")).first()], [3, d.getByRole("button", { name: R(ctx, "ops.aggregation.orders.handOverConfirm") }).last()]],
      after: () => closeDialogs(page),
    };
  }),
  "c-collect": phone("centre", async (page, ctx) => {
    await tall(page);
    const o = await orderReleased();
    await go(page, `/dashboard/aggregation/orders/${o.id}`);
    await page.locator("main").getByRole("button", { name: R(ctx, "ops.aggregation.orders.handOverBuyerAction") }).first().click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(500);
    const code = d.getByLabel(/pickup code|namba ya kuchukua/i).first();
    return { crop: [d], within: d, fixed: true, marks: [[1, code], [2, d.getByRole("button", { name: R(ctx, "ops.aggregation.collect.confirm") }).last()]], after: () => closeDialogs(page) };
  }),
  "c-matching": phone("centre", async (page, ctx) => {
    await kabodeStock();
    await orderToPrepare();
    await go(page, "/dashboard/aggregation/buyer-matching");
    const totals = page.locator("main dl").first();
    const setAside = button(page, ctx, "ops.aggregation.reserve.open");
    return { crop: [totals, card(setAside)], marks: [[1, totals], [2, setAside]] };
  }),
  "c-stock": phone("centre", async (page, ctx) => {
    await go(page, "/dashboard/aggregation/inventory");
    const bands = page.locator("main").getByRole("button", { name: R(ctx, "ops.aggregation.inventory.bands.FRESH") }).first().locator("xpath=..");
    const search = page.locator("main input[type=search]").first();
    const batch = page.locator("main li, main article").filter({ hasText: /kg/ }).first();
    return { crop: [bands, search, batch], marks: [[1, bands], [2, search], [3, batch]] };
  }),
  "c-loss": phone("centre", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/aggregation/inventory");
    await button(page, ctx, "ops.aggregation.stock.recordLoss").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    return { crop: [d], within: d, fixed: true, marks: [[1, d.getByLabel(R(ctx, "ops.aggregation.stock.lossKg")).first()], [2, d.getByText(R(ctx, "ops.aggregation.stock.lossWhy")).first().locator("xpath=..")], [3, d.getByRole("button", { name: R(ctx, "ops.aggregation.stock.lossConfirm") }).last()]], after: () => closeDialogs(page) };
  }),
  "c-stock-out": phone("centre", async (page, ctx) => {
    await go(page, "/dashboard/aggregation/stock-out");
    const sale = page.getByRole("button", { name: R(ctx, "ops.aggregation.dispatch.localSaleAction") }).first();
    return { crop: [page.locator("main h1, main [data-slot=page-header]").first(), card(sale)], marks: [[1, sale]] };
  }),
  "c-receive-ward": phone("centre", async (page, ctx) => {
    await wardLoad();
    await go(page, "/dashboard/aggregation/receive-ward");
    if (await page.getByText(/No ward centres linked|Hakuna vituo vya wadi/i).count()) throw new Error("this centre has no ward centres linked (none on this stack)");
    const incoming = page.getByRole("heading", { name: R(ctx, "ops.aggregation.ward.incoming") }).first();
    const receive = page.getByRole("button", { name: R(ctx, "ops.aggregation.ward.receiveAction") }).first();
    if (!(await receive.count())) return { crop: [incoming.locator("xpath=..")], marks: [[1, incoming]], missing: [2], why: "no load on the way from a ward centre" };
    return { crop: [incoming, card(receive)], marks: [[1, incoming], [2, receive]] };
  }),
  "c-reports": phone("centre", async (page, ctx) => {
    await go(page, "/dashboard/aggregation/reports");
    const period = page.getByRole("group").first().or(page.locator("main select").first());
    const tabs = page.getByRole("tablist").first();
    const csv = page.getByRole("button", { name: R(ctx, "ops.common.downloadCsv") }).first();
    return { crop: [period, tabs, csv], marks: [[1, period], [2, tabs], [3, csv]] };
  }),
  "c-farmers": phone("centre", async (page, ctx) => {
    await go(page, "/dashboard/aggregation/farmers");
    const search = page.getByLabel(R(ctx, "ops.aggregation.farmers.search")).first().or(page.locator("main input[type=search]").first());
    const totals = page.locator("main dl, main [class*=grid]").first();
    return { crop: [totals, search], marks: [[1, totals], [2, search]] };
  }),

  // ---- transporter
  "t-jobs": phone("transporter", async (page, ctx) => {
    await deliveryJob();
    await go(page, "/dashboard/transport-provider/jobs");
    const mine = heading(page, ctx, "ops.transport.jobs.mine");
    const open = heading(page, ctx, "ops.transport.jobs.open");
    return { crop: [mine.locator("xpath=.."), open.locator("xpath=..")], marks: [[1, mine], [2, open]] };
  }),
  "t-trips": phone("transporter", async (page, ctx) => {
    await openTrip();
    await go(page, "/dashboard/transport-provider/pickup-schedules");
    const create = button(page, ctx, "ops.transport.schedules.create");
    const first = page.locator("main li, main article").first();
    return { crop: [create, first], marks: [[1, create], [2, first]] };
  }),
  "t-trip-new": phone("transporter", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/transport-provider/pickup-schedules");
    await button(page, ctx, "ops.transport.schedules.create").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(500);
    const centreField = d.getByText(/^Centre|^Kituo/).first().locator("xpath=..");
    const route = d.getByLabel(/Route|Njia/i).first();
    await route.fill("Kangundo – Tala – Kivaani");
    const cap = d.getByLabel(R(ctx, "ops.transport.schedules.capacityKg")).first();
    return { crop: [centreField, cap], within: d, fixed: true, marks: [[1, centreField], [2, route], [3, cap]], after: () => closeDialogs(page) };
  }),
  "t-trip": phone("transporter", async (page, ctx) => {
    const s = await openTrip();
    await tripBooking();
    await go(page, `/dashboard/transport-provider/pickup-schedules/${s.id}`);
    const collect = heading(page, ctx, "ops.transport.schedules.toCollect");
    const change = button(page, ctx, "ops.transport.schedules.change");
    const cancel = button(page, ctx, "ops.transport.schedules.cancelTrip");
    return { crop: [change, collect, cancel], marks: [[1, collect], [2, change], [3, cancel]] };
  }),
  "t-earnings": phone("transporter", async (page, ctx) => {
    await go(page, "/dashboard/earnings");
    const period = page.getByRole("group").first().or(page.getByRole("tablist").first());
    const totals = page.locator("main dl").first().or(page.getByText(/Agreed prices|Bei mlizokubaliana/i).first().locator("xpath=ancestor::*[2]"));
    return { crop: [period, totals], marks: [[1, period], [2, totals]] };
  }),

  // ---- input provider
  "i-orders": phone("input", async (page, ctx) => {
    await go(page, "/dashboard/input-orders");
    const search = page.locator("main input[type=search]").first();
    const first = page.locator("main li, main article").first();
    return { crop: [search, first], marks: [[1, search], [2, first]] };
  }),
  "i-products": phone("input", async (page, ctx) => {
    await go(page, "/dashboard/inputs");
    const add = button(page, ctx, "ops.inputs.products.add");
    const first = page.locator("main li, main article").first();
    return { crop: [add, first], marks: [[1, add], [2, first]] };
  }),
  "i-product-form": phone("input", async (page, ctx) => {
    await tall(page);
    await go(page, "/dashboard/inputs");
    await button(page, ctx, "ops.inputs.products.add").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const name = d.locator("input").first();
    const price = d.getByLabel(R(ctx, "ops.inputs.products.priceKsh")).first();
    const save = button(d, ctx, "ops.inputs.products.save");
    return { crop: [d], within: d, fixed: true, marks: [[1, name], [2, price], [3, save]], after: () => closeDialogs(page) };
  }),
  "i-customers": phone("input", async (page, ctx) => {
    await go(page, "/dashboard/customers");
    const search = page.getByLabel(R(ctx, "ops.inputs.customers.search")).first().or(page.locator("main input[type=search]").first());
    const first = page.locator("main li, main article, main tbody tr").first();
    return { crop: [search, first], marks: [[1, search], [2, first]] };
  }),
  "i-sales": phone("input", async (page, ctx) => {
    await go(page, "/dashboard/input-provider");
    const month = page.getByText(R(ctx, "ops.common.thisMonth", { exact: true })).first();
    const toCollect = page.getByText(R(ctx, "ops.inputs.sales.toCollect")).first();
    return { crop: [card(month), card(toCollect)], marks: [[1, card(month)], [2, card(toCollect)]] };
  }),

  // ---- officer (desk)
  "o-area": desk("officer", async (page, ctx) => {
    await go(page, "/dashboard/county-officer");
    const week = page.getByRole("heading", { name: /Last 7 days|Siku 7/i }).first();
    const reports = heading(page, ctx, "ops.officer.reports.title");
    return { crop: [card(week), card(reports)], maxWidth: 1366, marks: [[1, card(week)], [2, card(reports)]] };
  }),
  "o-farmers": desk("officer", async (page, ctx) => {
    await go(page, "/dashboard/county-officer/farmers");
    const search = page.locator("main input[type=search]").first();
    const filter = page.getByRole("button", { name: /^Filter|^Chuja/i }).first();
    const dl = page.getByRole("button", { name: R(ctx, "ops.officer.farmers.download") }).first();
    return { crop: [search, filter, dl, page.locator("main table, main ul").first()], marks: [[1, search], [2, filter], [3, dl]] };
  }),
  "o-quality": desk("officer", async (page, ctx) => {
    await go(page, "/dashboard/county-officer/quality-standards");
    const filters = page.locator("main form, main fieldset").first().or(page.locator("main select, main [role=combobox]").first().locator("xpath=ancestor::*[2]"));
    const csv = page.getByRole("button", { name: /Download CSV|Pakua CSV/i }).first();
    return { crop: [filters, csv], marks: [[1, filters], [2, csv]] };
  }),
  "o-advice": desk("officer", async (page, ctx) => {
    await go(page, "/dashboard/county-officer/advisory");
    const who = page.getByText(R(ctx, "ops.officer.advisory.who")).first().locator("xpath=..");
    const title = page.getByLabel(/^Title|^Kichwa/i).first();
    const msg = page.locator("main textarea").first();
    return { crop: [who, msg], marks: [[1, who], [2, title], [3, msg]] };
  }),
  "o-centres": desk("officer", async (page) => {
    await go(page, "/dashboard/county-officer/centers");
    const totals = page.locator("main dl, main [class*=grid]").first();
    const first = page.locator("main tbody tr, main li, main article").first();
    return { crop: [totals, first], marks: [[1, totals], [2, first]] };
  }),

  // ---- staff / admin (desk)
  "s-home": desk("staff", async (page, ctx) => {
    await go(page, "/dashboard/staff");
    const month = page.getByRole("heading", { name: /This month|Mwezi huu/i }).first();
    const targets = page.getByRole("heading", { name: R(ctx, "ops.staff.targets.title") }).first();
    return { crop: [card(month), card(targets)], marks: [[1, card(month)], [2, card(targets)]] };
  }),
  "s-users": desk("staff", async (page, ctx) => {
    await go(page, "/dashboard/staff/users");
    const search = page.locator("main input[type=search]").first();
    const add = button(page, ctx, "ops.staff.users.add");
    return { crop: [add, search, page.locator("main table").first()], marks: [[1, search], [2, add]] };
  }),
  "s-add-user": desk("staff", async (page, ctx) => {
    await go(page, "/dashboard/staff/users");
    await button(page, ctx, "ops.staff.users.add").click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const role = d.getByText(/^Role|^Jukumu/).first().locator("xpath=..");
    const first = d.getByLabel(/First name|Jina la kwanza/i).first();
    const create = button(d, ctx, "ops.staff.users.create");
    return { crop: [d], within: d, fixed: true, marks: [[1, role], [2, first], [3, create]], after: () => closeDialogs(page) };
  }),
  "s-messages": desk("staff", async (page, ctx) => {
    await go(page, "/dashboard/staff/messages");
    await page.getByRole("group", { name: R(ctx, "ops.staff.messages.who") }).getByRole("checkbox").first().check().catch(() => {});
    // The reach preview (which tells the page the server takes a Kiswahili version) runs once "Where?" is chosen.
    await page.getByRole("combobox").first().click().catch(() => {});
    await page.getByRole("option").first().click().catch(() => {});
    await page.waitForTimeout(2000);
    const who = page.getByText(R(ctx, "ops.staff.messages.who")).first().locator("xpath=..");
    const en = page.getByLabel(R(ctx, "ops.staff.messages.messageEn")).first();
    const sw = page.getByText(R(ctx, "ops.staff.messages.swTitle")).first().locator("xpath=..");
    if (!(await sw.count())) return { crop: [who, en], marks: [[1, who], [2, en]], missing: [3], why: "this backend does not offer the Kiswahili version yet" };
    return { crop: [who, sw], marks: [[1, who], [2, en], [3, sw]] };
  }),
  "s-groups": desk("staff", async (page, ctx) => {
    const groups = list(await api.get("staff", "/farmer-groups?limit=50"));
    if (!groups.length) await api.post("staff", "/farmer-groups", { name: "Kivaani Sweet Potato Growers", county: "Machakos", subCounty: "Kangundo", description: "Farmers around Kivaani market" }, { ok: false });
    await go(page, "/dashboard/staff/farmer-groups");
    const create = button(page, ctx, "ops.staff.groups.create");
    const first = page.locator("main tbody tr, main li").first();
    return { crop: [create, first], marks: [[1, create], [2, first]] };
  }),
  "s-centres": desk("staff", async (page, ctx) => {
    await go(page, "/dashboard/staff/aggregation-centers");
    const add = button(page, ctx, "ops.staff.centres.add");
    const first = page.locator("main tbody tr, main li").first();
    return { crop: [add, first], marks: [[1, add], [2, first]] };
  }),
  "s-locations": desk("staff", async (page) => {
    await go(page, "/dashboard/staff/locations");
    const tabs = page.getByRole("tablist").first();
    const add = page.locator("main").getByRole("button", { name: /^(Add|Ongeza)/i }).first();
    return { crop: [tabs, add, page.locator("main table, main ul").first()], marks: [[1, tabs], [2, add]] };
  }),
  "s-produce": desk("staff", async (page) => {
    await go(page, "/dashboard/staff/commodity-settings");
    const tabs = page.getByRole("tablist").first();
    return { crop: [tabs, page.locator("main table, main ul").first()], marks: [[1, tabs]] };
  }),
  "s-logs": desk("staff", async (page) => {
    await go(page, "/dashboard/staff/activity-logs");
    const filters = page.locator("main select, main [role=combobox], main input[type=search]").first().locator("xpath=ancestor::*[2]");
    const csv = page.getByRole("button", { name: /Download CSV|Pakua CSV/i }).first();
    return { crop: [filters, csv, page.locator("main table").first()], marks: [[1, filters], [2, csv]] };
  }),
  "s-reports": desk("staff", async (page, ctx) => {
    await go(page, "/dashboard/staff/reports");
    const report = page.getByText(/^Report$|^Ripoti$/).first().locator("xpath=..");
    const make = button(page, ctx, "ops.staff.reports.make");
    return { crop: [report, make], marks: [[1, report], [2, make]] };
  }),
  "s-approvals": desk("staff", async (page, ctx) => {
    await pendingListing();
    await go(page, "/dashboard/lead-farmer");
    const approve = button(page, ctx, "farmer.approvals.approve", { exact: true });
    return { crop: [card(approve)], marks: [[1, card(approve)], [2, approve]] };
  }),
  "a-targets": desk("admin", async (page, ctx) => {
    await go(page, "/dashboard/staff");
    await page.getByRole("button", { name: /Set targets|Change targets|Weka malengo|Badilisha malengo/i }).first().click();
    const d = dialog(page);
    await d.waitFor();
    await page.waitForTimeout(400);
    const fields = d.locator("input").first().locator("xpath=ancestor::*[3]");
    const save = button(d, ctx, "ops.staff.targets.save");
    return { crop: [d], within: d, fixed: true, marks: [[1, fields], [2, save]], after: () => closeDialogs(page) };
  }),
};

export default {
  base: BASE,
  languages: ["en", "sw"],
  outDir: (lang) => `../../src/help/shots/${lang}`,
  publicPath: (lang) => `shots/${lang}`,
  manifest: (lang) => `../../src/help/shots.${lang}.json`,
  maxWidth: 1366,
  targetBytes: 70_000,
  viewports: {
    phone: { width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    desk: { width: 1366, height: 768, deviceScaleFactor: 1 },
  },
  context: { locale: "en-GB", timezoneId: "Africa/Nairobi" },
  css: `[data-sonner-toaster], [data-sonner-toast], .vite-error-overlay, vite-error-overlay, ol.z-\\[100\\], li[data-radix-collection-item][data-state] { display: none !important; }
    *, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }`,
  /** Reuse a saved session for the role (cookies + local storage). */
  async contextFor(role) {
    if (!role) return {};
    const f = stateFile(BASE, role);
    return fs.existsSync(f) ? { storageState: f } : {};
  },
  async login(page, role) {
    await page.goto(`${BASE}/dashboard`);
    await page.waitForTimeout(1200);
    if (page.url().includes("/login")) await signIn(page, role);
  },
  async setLanguage(page, lang, { role }) {
    if (!role) await page.goto(`${BASE}/login`);
    const target = page.locator(`button[lang=${lang}]`).first();
    await target.waitFor({ timeout: 15_000 }).catch(() => {});
    if ((await target.getAttribute("aria-pressed").catch(() => null)) !== "true") {
      await target.click().catch(() => {});
      await page.waitForTimeout(1200);
    }
  },
  async setup(ctx) {
    // One page just to sign in the roles whose sessions are missing or expired.
    const page = await ctx.pageFor("phone", null);
    await ensureSessions(page, ["farmer", "lead", "buyer", "centre", "transporter", "input", "officer", "staff", "admin"]);
  },
  async teardown() {
    // Put the demo accounts back on English (the default).
    for (const role of ["farmer", "lead", "buyer", "centre", "transporter", "input", "officer", "staff", "admin"]) {
      await api.patch(role, "/users/me", { preferredLanguage: "en" }, { ok: false }).catch(() => {});
    }
  },
  shots: SHOTS,
  recipes,
};
