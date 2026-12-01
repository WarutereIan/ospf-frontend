/** Registers the "ops" messages. Import for its side effect from every module that uses `ops.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/ops";
import sw from "../locales/sw/ops";

registerNamespace("ops", en, sw);
