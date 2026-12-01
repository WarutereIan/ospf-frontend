/** Kiswahili messages (drafts, partial: missing keys fall back to English). */
import type { PartialMessages } from "../../types";
import type { Messages } from "../en";
import common from "./common";
import status from "./status";
import auth from "./auth";

/** Shared namespaces only; role namespaces are registered lazily (see ../en/index.ts). */
export const sw: PartialMessages<Messages> = { common, status, auth };
