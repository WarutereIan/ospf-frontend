/** Kiswahili help content (DRAFT, awaiting native-speaker review): same ids, figures and marks as ../en. */
import type { HelpContent } from "../../types.ts";
import { categories } from "./categories.ts";
import { account } from "./account.ts";
import { farmer } from "./farmer.ts";
import { ussd } from "./ussd.ts";
import { lead } from "./lead.ts";
import { buyer } from "./buyer.ts";
import { centre } from "./centre.ts";
import { transport } from "./transport.ts";
import { input } from "./input.ts";
import { officer } from "./officer.ts";
import { staff } from "./staff.ts";

const content: HelpContent = {
  categories,
  guides: [...account, ...farmer, ...ussd, ...lead, ...buyer, ...centre, ...transport, ...input, ...officer, ...staff],
};

export default content;
