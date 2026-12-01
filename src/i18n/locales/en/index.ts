/**
 * English messages: the source of truth for every translation key.
 * To add a namespace: create `<name>.ts` here and in ../sw, then register it
 * in both index files.
 */
import common from "./common";
import status from "./status";
import farmer from "./farmer";
import buyer from "./buyer";
import ops from "./ops";
import auth from "./auth";
import landing from "./landing";

export const en = { common, status, farmer, buyer, ops, auth, landing };

export type Messages = typeof en;
