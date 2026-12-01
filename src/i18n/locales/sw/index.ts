/** Kiswahili messages (drafts, partial: missing keys fall back to English). */
import type { PartialMessages } from "../../types";
import type { Messages } from "../en";
import common from "./common";
import status from "./status";
import farmer from "./farmer";
import buyer from "./buyer";
import ops from "./ops";
import auth from "./auth";
import landing from "./landing";

export const sw: PartialMessages<Messages> = { common, status, farmer, buyer, ops, auth, landing };
