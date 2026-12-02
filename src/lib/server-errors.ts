/**
 * Server reasons → plain English / Kiswahili (audit round 3, P2 "errors").
 *
 * The backend sends a stable `code` with refusals it expects people to hit
 * (AUDIT3_CONTRACT.md). Each known code maps to a translated sentence. Older
 * builds without codes are matched on their English message. Unknown reasons
 * return null so the screen keeps its own fallback; "Check your data and try
 * again" is only for real network failures (see `isNetworkFailure`).
 */
import type { TFunction, TranslationKey } from "@/i18n";
import { ApiError } from "@/lib/api-client";

type Key = TranslationKey & `common.serverErrors.${string}`;

/** code → message key. Keep in step with AUDIT3_CONTRACT.md "Error codes". */
const BY_CODE: Record<string, Key> = {
  // AUDIT3_CONTRACT.md §0
  PICKUP_TOO_EARLY: "common.serverErrors.pickupTooEarly",
  PAYMENT_TICK_REQUIRED: "common.serverErrors.paymentTick",
  PAYMENT_AMOUNT_MISMATCH: "common.serverErrors.paymentAmount",
  PAYMENT_REFERENCE_REQUIRED: "common.serverErrors.paymentReference",
  PAYMENT_NOTE_REQUIRED: "common.serverErrors.paymentNote",
  PICKUP_CODE_REQUIRED: "common.serverErrors.pickupCodeRequired",
  PICKUP_CODE_MISMATCH: "common.serverErrors.pickupCodeWrong",
  LISTING_HAS_OPEN_ORDER: "common.serverErrors.listingHasOrder",
  LISTING_NOT_AWAITING_FARMER: "common.serverErrors.notAwaitingFarmer",
  PRICE_REQUIRED: "common.serverErrors.priceRequired",
  ORDER_WRONG_STATUS: "common.serverErrors.changed",
  RFQ_KG_EXCEEDED: "common.serverErrors.awardTooMuch",
  RFQ_NOT_AWARDABLE: "common.serverErrors.rfqNotAwardable",
  STOCK_NOT_ENOUGH: "common.serverErrors.notEnoughStock",
  PICKUP_SCHEDULE_FULL: "common.serverErrors.pickupFull",
  BATCH_NOT_FOUND: "common.serverErrors.notFound",
  TEST_MESSAGE_RATE_LIMIT: "common.serverErrors.tooMany",
  // Older / other names kept for safety

  PICKUP_FULL: "common.serverErrors.pickupFull",
  PICKUP_CLOSED: "common.serverErrors.pickupClosed",
  NOT_ENOUGH_STOCK: "common.serverErrors.notEnoughStock",
  INSUFFICIENT_STOCK: "common.serverErrors.notEnoughStock",
  LISTING_NOT_AVAILABLE: "common.serverErrors.listingGone",
  LISTING_NOT_ACTIVE: "common.serverErrors.listingGone",
  ORDER_STATUS_CHANGED: "common.serverErrors.changed",
  INVALID_STATUS_TRANSITION: "common.serverErrors.changed",
  STALE_STATUS: "common.serverErrors.changed",
  OFFER_EXPIRED: "common.serverErrors.offerExpired",
  OFFER_LIMIT_REACHED: "common.serverErrors.offerLimit",
  NEGOTIATION_CLOSED: "common.serverErrors.offerClosed",
  RFQ_CLOSED: "common.serverErrors.rfqClosed",
  QUOTE_EXISTS: "common.serverErrors.quoteExists",
  DUPLICATE_QUOTE: "common.serverErrors.quoteExists",
  AWARD_EXCEEDS_QUANTITY: "common.serverErrors.awardTooMuch",
  AWARD_EXCEEDS_QUOTE: "common.serverErrors.awardTooMuch",
  REQUEST_CLOSED: "common.serverErrors.requestClosed",
  OFFER_EXCEEDS_REQUEST: "common.serverErrors.offerTooMuch",
  DUPLICATE_OFFER: "common.serverErrors.offerExists",
  MPESA_NUMBER_REQUIRED: "common.serverErrors.mpesaRequired",
  INVALID_PHONE: "common.serverErrors.badPhone",
  PAYMENT_ALREADY_DECLARED: "common.serverErrors.paymentDeclared",
  PAYMENT_REFERENCE_USED: "common.serverErrors.referenceUsed",
  DUPLICATE_TRANSACTION_REFERENCE: "common.serverErrors.referenceUsed",
  PRICE_OUT_OF_RANGE: "common.serverErrors.priceOutOfRange",
  DATE_IN_PAST: "common.serverErrors.dateInPast",
  DATE_ORDER: "common.serverErrors.dateOrder",
  DATE_ORDER_INVALID: "common.serverErrors.dateOrder",
  NOT_YOUR_RECORD: "common.serverErrors.forbidden",
  FORBIDDEN: "common.serverErrors.forbidden",
  NOT_FOUND: "common.serverErrors.notFound",
  ALREADY_CONFIRMED: "common.serverErrors.alreadyDone",
};

/** Older servers: English message patterns → message key. */
const BY_MESSAGE: Array<[RegExp, Key]> = [
  [/before the scheduled time/i, "common.serverErrors.pickupTooEarly"],
  [/(schedule|slot).*(full|capacity)|no (space|capacity) left/i, "common.serverErrors.pickupFull"],
  [/(insufficient|not enough).*(stock|quantity|available)|exceeds available/i, "common.serverErrors.notEnoughStock"],
  [/listing.*(not (available|active)|no longer)/i, "common.serverErrors.listingGone"],
  [/cannot (transition|change).*status|invalid status transition|status.*already/i, "common.serverErrors.changed"],
  [/offer.*expired/i, "common.serverErrors.offerExpired"],
  [/(max(imum)?|limit).*(offers|counter)/i, "common.serverErrors.offerLimit"],
  [/rfq.*(closed|not open|no longer)|quotes? (are )?closed/i, "common.serverErrors.rfqClosed"],
  [/already (submitted|sent) a (quote|response)|one live quote/i, "common.serverErrors.quoteExists"],
  [/award.*(exceed|more than)/i, "common.serverErrors.awardTooMuch"],
  [/(request|sourcing).*(closed|not open)/i, "common.serverErrors.requestClosed"],
  [/already (made|sent) an offer/i, "common.serverErrors.offerExists"],
  [/m-?pesa number/i, "common.serverErrors.mpesaRequired"],
  [/transaction reference.*(used|exists|duplicate)/i, "common.serverErrors.referenceUsed"],
  [/payment.*already (declared|recorded|submitted)/i, "common.serverErrors.paymentDeclared"],
  [/date.*(past|before today)/i, "common.serverErrors.dateInPast"],
  [/must be (before|after)/i, "common.serverErrors.dateOrder"],
];

/** The server's code, if any (top-level `code`, or inside `details`). */
export function serverErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.code) return error.code;
  const d = error.details as { code?: unknown } | undefined;
  return d && typeof d === "object" && typeof d.code === "string" ? d.code : null;
}

/** A translated sentence for a known server refusal, else null. */
export function serverErrorText(t: TFunction, error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status === 0) return null;
  const code = serverErrorCode(error);
  if (code && BY_CODE[code]) return t(BY_CODE[code]);
  if (error.status === 409) return t("common.serverErrors.changed");
  if (error.status === 403) return t("common.serverErrors.forbidden");
  const text = `${error.message} ${error.error ?? ""}`;
  for (const [re, key] of BY_MESSAGE) if (re.test(text)) return t(key);
  if (error.status === 404) return t("common.serverErrors.notFound");
  return null;
}
