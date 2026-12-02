/** Activity-log words shared by the staff home and the activity log. */
import { useCallback } from "react";
import { useT } from "@/i18n";
import "@/i18n/ns/ops";

/**
 * Action words: the screen's own translation of the stored action when it has one (so Kiswahili
 * works), else the server's `actionLabel` (fix round), else the action in plain letters.
 */
export function useActionLabel() {
  const t = useT();
  return useCallback(
    (action: string, serverLabel?: string | null, metadata?: unknown): string => {
      const m = (metadata && typeof metadata === "object" ? metadata : {}) as { generated?: unknown };
      const a = action === "USER_PASSWORD_RESET" && m.generated === false ? "USER_PASSWORD_SET" : action;
      const plain = a.replace(/_/g, " ").toLowerCase();
      return t.dynamic(`ops.staff.logs.actions.${a.toUpperCase()}`, undefined, serverLabel || plain.charAt(0).toUpperCase() + plain.slice(1));
    },
    [t],
  );
}
