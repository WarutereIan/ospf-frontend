/** Registers the "buyer" messages. Import for its side effect from every module that uses `buyer.*` keys. */
import { registerNamespace } from "../core";
import en from "../locales/en/buyer";
import sw from "../locales/sw/buyer";

registerNamespace("buyer", en, sw);
