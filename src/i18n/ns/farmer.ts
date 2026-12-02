/** Registers the "farmer" messages. Import for its side effect from every module that uses `farmer.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/farmer";

// Kiswahili is downloaded only when it is in use (core.ts loadLanguage).
registerNamespace("farmer", en, () => import("../locales/sw/farmer"));
