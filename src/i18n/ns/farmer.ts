/** Registers the "farmer" messages. Import for its side effect from every module that uses `farmer.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/farmer";
import sw from "../locales/sw/farmer";

registerNamespace("farmer", en, sw);
