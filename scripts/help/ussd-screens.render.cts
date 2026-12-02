/**
 * Renders the USSD screens used by the help (src/help/ussd-screens.{en,sw}.json) from
 * the BACKEND's own screen builders and texts, with fictional sample data.
 * Run through scripts/help/ussd-screens.mjs (it runs this file with the
 * backend's ts-node, from the backend folder). Prints JSON on stdout.
 */
/* eslint-disable */
const BE = process.env.BACKEND_DIR as string;
const S = require(BE + '/src/modules/ussd/ussd-screens');
const I = require(BE + '/src/common/i18n');
const t = I.t;
const out: Record<string, Record<string, string>> = {};
const missing: string[] = [];
for (const lang of ['en', 'sw']) {
  const o: Record<string, string> = {};
  const L = lang as any;
  o.pinSetup = t(L, 'ussd.pin.setupStart');
  o.pinConfirm = t(L, 'ussd.pin.confirm');
  o.pinEnter = t(L, 'ussd.pin.enter');
  o.pinWrong = S.wrongPinScreen(L, 2);
  o.pinLocked = S.lockedScreen(L, 30);
  o.pinTooEasy = t(L, 'ussd.pin.tooEasy');
  o.main = S.mainMenu(L);
  o.notRegistered = t(L, 'ussd.notRegistered');
  const orders = [
    { id: '1', orderNumber: 'ORD-20261202-000005', status: 'ORDER_PLACED', quantity: 50, variety: 'KABODE', pricePerKg: 40, totalAmount: 2000, buyerName: 'Sarah Mwangi', payment: null, escrowId: null },
    { id: '2', orderNumber: 'ORD-20261202-000001', status: 'PAYMENT_SECURED', quantity: 40, variety: 'KABODE', pricePerKg: 38.5, totalAmount: 1540, buyerName: 'Sarah Mwangi', payment: { status: 'SECURED', method: 'MPESA', transactionReference: 'QJK3XYZ7AB', amount: 1540 }, escrowId: 'e' },
    { id: '3', orderNumber: 'ORD-20261202-000002', status: 'ORDER_ACCEPTED', quantity: 20, variety: 'KENYA', pricePerKg: 45, totalAmount: 900, buyerName: 'Sarah Mwangi', payment: null, escrowId: null },
    { id: '4', orderNumber: 'ORD-20261202-000004', status: 'COMPLETED', quantity: 10, variety: 'KENYA', pricePerKg: 45, totalAmount: 450, buyerName: 'Sarah Mwangi', payment: null, escrowId: null },
  ];
  o.orders = S.renderListPage(L, S.orderListHeader(L), orders, S.orderLine(L), 0).text;
  o.orderNew = S.orderDetail(L, orders[0]).text;
  o.orderPaid = S.orderDetail(L, orders[1]).text;
  o.orderAccepted = S.orderDetail(L, orders[2]).text;
  o.accepted = t(L, 'ussd.order.accepted', { order: 'ORD-20261202-000005' });
  o.confirmed = t(L, 'ussd.order.confirmed', { amount: I.formatKsh(1540), order: 'ORD-20261202-000001' });
  o.disputeAsk = S.disputeAsk(L, 1540);
  o.disputed = t(L, 'ussd.order.disputed', { order: 'ORD-20261202-000001' });
  o.orderPickup = S.orderPickupScreen(L, { place: 'Kivaani, near the church', date: new Date('2026-12-03T08:00:00Z'), time: '11:00' });
  const pays = [
    { id: 'p1', orderNumber: 'ORD-20261202-000001', amount: 1540, status: 'SECURED', method: 'MPESA', transactionReference: 'QJK3XYZ7AB', date: new Date('2026-12-02T08:00:00Z') },
    { id: 'p2', orderNumber: 'ORD-20261202-000004', amount: 450, status: 'CONFIRMED_BY_FARMER', method: 'MPESA', transactionReference: 'TKL4ABC123', date: new Date('2026-12-02T07:00:00Z') },
  ];
  o.payments = S.renderListPage(L, S.paymentListHeader(L), pays, S.paymentLine(L), 0).text;
  o.paymentDetail = S.paymentDetail(L, pays[0]);
  o.pickupsMenu = S.pickupsMenu(L);
  o.centres = S.renderListPage(L, S.centresHeader(L), [{ id: 'c', name: 'Kangundo Aggregation Center' }, { id: 'd', name: 'Kangundo East Ward Centre' }], S.centreLine, 0).text;
  const sch = [{ id: 's', date: new Date('2026-12-03T08:00:00Z'), time: '11:00', availableKg: 850, centreName: 'Kangundo Aggregation Center' }, { id: 's2', date: new Date('2026-12-05T08:00:00Z'), time: '09:00', availableKg: 1000, centreName: 'Kangundo Aggregation Center' }];
  o.dates = S.renderListPage(L, S.centresHeader(L), sch, S.scheduleLine(L), 0).text.replace(S.centresHeader(L), 'Kangundo Aggregation Center');
  o.scheduleDetail = S.scheduleDetail(L, sch[0]);
  o.pickupQty = S.pickupQtyAsk(L, 850);
  o.pickupConfirm = S.pickupConfirm(L, sch[0], 150);
  o.booked = t(L, 'ussd.pickups.booked', { date: I.formatDate(sch[0].date, L), time: I.formatTime('11:00', L), kg: I.formatKg(150) });
  const bk = [{ id: 'b', quantity: 150, status: 'confirmed', pickupConfirmed: false, date: sch[0].date, time: '11:00', place: 'Kivaani, near the church' }];
  o.bookings = S.renderListPage(L, t(L, 'ussd.pickups.mine'), bk, S.bookingLine(L), 0).text;
  o.bookingDetail = S.bookingDetail(L, bk[0]).text;
  o.variety = S.varietyChoice(L);
  o.grade = S.gradeChoice(L);
  o.collectedOk = t(L, 'ussd.pickups.collectedOk');
  o.prices = S.pricesScreen(L, [{ variety: 'KABODE', label: 'Kabode', grade: 'B', pricePerKg: 39, avgPricePerKg: 39, minPricePerKg: 36, maxPricePerKg: 42, sampleSize: 6, sellers: 4, listings: 6, source: 'SALES', reason: null, windowDays: 30 }, { variety: 'KENYA', label: 'Kenya', grade: 'A', pricePerKg: 45, avgPricePerKg: 45, minPricePerKg: 43, maxPricePerKg: 47, sampleSize: 3, sellers: 3, listings: 3, source: 'SALES', reason: null, windowDays: 30 }]);
  const req = [{ id: 'r', buyerName: 'Sarah Mwangi', variety: 'KABODE', quantity: 300, unit: 'kg', pricePerUnit: 44, priceUnit: 'kg', deadline: new Date('2026-12-09T09:00:00Z') }];
  o.requests = S.renderListPage(L, S.requestsHeader(L), req, S.requestLine(L), 0).text;
  o.requestDetail = S.requestDetail(L, req[0]);
  const stock = [{ batchId: 'B1', variety: 'KABODE', qualityGrade: 'B', quantity: 260 }];
  o.stock = S.renderListPage(L, S.stockHeader(L), stock, S.stockLine(L), 0).text;
  o.offerPrice = S.offerPriceAsk(L);
  try { o.offerConfirm = S.offerConfirm(L, stock[0], 44, 150); } catch (e) { o.offerConfirm = String(e); }
  o.offerSent = t(L, 'ussd.request.sent');
  o.noStock = t(L, 'ussd.request.noStock');
  const inp = [{ id: 'i', name: 'Kabode vines (certified)', price: 5, unit: 'cutting', stock: 800, location: 'Nairobi' }];
  o.inputs = S.renderListPage(L, S.inputsHeader(L), inp, S.inputLine(L), 0).text;
  o.inputDetail = S.inputDetail(L, inp[0]);
  o.inputQty = t(L, 'ussd.inputs.qtyAsk', { unit: 'cutting' });
  o.inputConfirm = S.inputConfirm(L, inp[0], 200);
  o.inputOrdered = S.inputOrdered(L, 'INP-20261202-000002', 'Nairobi');
  const adv = [{ id: 'a', title: 'Keep roots in the shade', message: 'Mvua inakuja. Weka viazi kivulini na upeleke kituoni ndani ya siku 2 baada ya kuvuna.' }];
  o.advice = S.renderListPage(L, S.adviceHeader(L), adv, S.adviceLine(L), 0).text;
  o.adviceDetail = S.adviceDetail(L, adv[0]);
  const prod = [
    { kind: 'listing', id: 'l1', variety: 'KABODE', quantity: 200, availableQuantity: 200, pricePerKg: 40, status: 'ACTIVE', approved: true },
    { kind: 'listing', id: 'l2', variety: 'SPK004', quantity: 120, availableQuantity: 120, pricePerKg: 42, status: 'REVISION_REQUESTED', approved: false },
    { kind: 'stock', batchId: 'B1', variety: 'KABODE', qualityGrade: 'B', quantity: 260, centre: 'Kangundo Aggregation Center' },
  ];
  o.produce = S.renderListPage(L, S.produceHeader(L), prod, S.produceLine(L), 0).text;
  o.produceDetail = S.produceDetail(L, prod[0]);
  o.produceStock = S.produceDetail(L, prod[2]);
  o.producePrice = S.producePriceAsk(L, 40);
  o.producePriceConfirm = S.producePriceConfirm(L, 42, true);
  o.producePriceSaved = t(L, 'ussd.produce.priceSavedReview', { price: I.formatKsh(42) });
  o.langChoose = t(L, 'ussd.lang.choose');
  o.exit = t(L, 'ussd.exit');
    // Language screen (the same in both languages).
  o.language = t(L, 'ussd.lang.choose');
  // Produce a centre received, waiting for the farmer (AUDIT3_CONTRACT §1). Rendered by the backend when it has the
  // screen; until then the contract's wording (marked in "pending").
  const awaiting = { kind: 'listing', id: 'l3', variety: 'KABODE', qualityGrade: 'A', quantity: 50, availableQuantity: 50, pricePerKg: 38.5, suggestedPricePerKg: 38.5, status: 'AWAITING_FARMER', approved: false, centre: 'Kangundo', awaitingFarmer: true };
  let awaitingText = '';
  try { awaitingText = S.produceDetail(L, awaiting); } catch { awaitingText = ''; }
  if (!awaitingText || !/38/.test(awaitingText) || /ussd\./.test(awaitingText)) {
    awaitingText = L === 'sw'
      ? '50kg Kabode A Kangundo\n1. Uza kwa KSh 38.50/kg\n2. Badilisha bei\n3. Acha kituoni\n0. Rudi'
      : '50kg Kabode A at Kangundo\n1. Sell at KSh 38.50/kg\n2. Change price\n3. Keep at centre\n0. Back';
    if (!missing.includes('produceAwaiting')) missing.push('produceAwaiting');
  }
  o.produceAwaiting = awaitingText;
  out[lang] = o;
}
console.log(JSON.stringify({ pending: missing, screens: out }));
