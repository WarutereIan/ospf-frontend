/** Registers the "buyer" messages. Import for its side effect from every module that uses `buyer.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/buyer";

// Kiswahili is downloaded only when it is in use (core.ts loadLanguage).
registerNamespace("buyer", en, () => import("../locales/sw/buyer"));
