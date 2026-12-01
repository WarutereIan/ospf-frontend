/**
 * English messages: the source of truth for every translation key.
 * To add a namespace: create `<name>.ts` here and in ../sw, then register it
 * in both index files.
 */
import common from "./common";
import status from "./status";
import auth from "./auth";
import type farmer from "./farmer";
import type buyer from "./buyer";
import type ops from "./ops";
import type landing from "./landing";

/**
 * Bundled with every page: the shared namespaces. Role namespaces (farmer, buyer, ops) are
 * registered by the page modules that use them (`import "@/i18n/ns/farmer"`), so each role only
 * downloads its own copy; `landing` is used at build time only (scripts/landing).
 */
export const en = { common, status, auth };

/** Every namespace, for typing keys (TranslationKey) — including the lazily registered ones. */
export type Messages = typeof en & {
  farmer: typeof farmer;
  buyer: typeof buyer;
  ops: typeof ops;
  landing: typeof landing;
};
