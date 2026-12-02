/** Everything the help needs in English, as one lazily loaded chunk (see ../../data.ts). */
import content from "./index.ts";
import shots from "../../shots.en.json";
import ussd from "../../ussd-screens.en.json";
import type { HelpData } from "../../data";

const bundle: HelpData = { lang: "en", content, shots: shots as HelpData["shots"], ussd: ussd.screens };

export default bundle;
