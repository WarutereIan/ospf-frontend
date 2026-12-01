import { useEffect, useState } from "react";
import { subscribeAnnouncements } from "@/lib/announce";

/** Visually hidden polite + assertive live regions fed by `announce()`. Render once. */
export function LiveAnnouncer() {
  const [polite, setPolite] = useState("");
  const [assertive, setAssertive] = useState("");
  useEffect(
    () =>
      subscribeAnnouncements((message, politeness) => {
        const set = politeness === "assertive" ? setAssertive : setPolite;
        // Clear first so repeating the same message is announced again.
        set("");
        window.setTimeout(() => set(message), 50);
      }),
    [],
  );
  return (
    <div className="sr-only">
      <div role="status" aria-live="polite" aria-atomic="true">
        {polite}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true">
        {assertive}
      </div>
    </div>
  );
}
