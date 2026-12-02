/** Registers the "ops" messages. Import for its side effect from every module that uses `ops.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/ops";

// Kiswahili is downloaded only when it is in use (core.ts loadLanguage).
registerNamespace("ops", en, () => import("../locales/sw/ops"));
