/** Registers the "help" messages. Import for its side effect from every module that uses `help.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/help";
import sw from "../locales/sw/help";

registerNamespace("help", en, sw);
