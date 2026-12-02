/** Everything the help needs in Kiswahili, as one lazily loaded chunk (see ../../data.ts). */
import content from "./index.ts";
import shots from "../../shots.sw.json";
import ussd from "../../ussd-screens.sw.json";
import type { HelpData } from "../../data";

const bundle: HelpData = { lang: "sw", content, shots: shots as HelpData["shots"], ussd: ussd.screens };

export default bundle;
