/** Activity-log words shared by the staff home and the activity log. */
import { useCallback } from "react";
import { useT } from "@/i18n";
import "@/i18n/ns/ops";

/**
 * Action words, in the screen's language: the screen's own translation of the stored action
 * (every action the backend writes has one, en + sw), else the server's label in that language
 * (`actionLabelSw` / `labelSw`, round 3), else its English `actionLabel`, else the action in
 * plain words ("Rfq awarded" never shows next to Kiswahili when a translation exists).
 */
export function useActionLabel() {
  const t = useT();
  return useCallback(
    (action: string, serverLabel?: string | null, metadata?: unknown, serverLabelSw?: string | null): string => {
      const m = (metadata && typeof metadata === "object" ? metadata : {}) as { generated?: unknown };
      const a = (action === "USER_PASSWORD_RESET" && m.generated === false ? "USER_PASSWORD_SET" : action).toUpperCase();
      const plain = a.replace(/_/g, " ").toLowerCase();
      const fallback = (t.lang === "sw" && serverLabelSw) || serverLabel || plain.charAt(0).toUpperCase() + plain.slice(1);
      return t.dynamic(`ops.staff.logs.actions.${a}`, undefined, "") || t.dynamic(`ops.desk3.actions.${a}`, undefined, fallback);
    },
    [t],
  );
}
