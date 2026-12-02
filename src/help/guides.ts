/** Which guides a viewer may read, and finding a guide by its id or an old id. */
import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { canRead, type HelpRole } from "./audience.ts";
import type { HelpData } from "./data";
import type { HelpGuide } from "./types.ts";

export type HelpSurface = "app" | "public";

/** Guides this viewer may read (public help: public guides only). */
export function useReadableGuides(data: HelpData | null, surface: HelpSurface): HelpGuide[] {
  const { role } = useAuth();
  const viewer = (surface === "public" ? null : role) as HelpRole | null;
  return useMemo(() => (data ? data.content.guides.filter((g) => canRead(viewer, g)) : []), [data, viewer]);
}


/** A guide id, or an old id that should land on a guide (legacyIds). */
export function findGuide(guides: HelpGuide[], id: string): { guide: HelpGuide | null; legacy: boolean } {
  const direct = guides.find((g) => g.id === id);
  if (direct) return { guide: direct, legacy: false };
  const old = guides.find((g) => g.legacyIds?.includes(id));
  return { guide: old ?? null, legacy: !!old };
}

