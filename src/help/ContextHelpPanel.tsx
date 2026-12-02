/**
 * Inside the "How do I…?" sheet: the screen's first guide opens at once (the
 * starting guide is chosen while rendering, so the list never flashes), with
 * Back to the screen's guides and search, and a link to the full guides.
 */
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HelpIcon } from "./icons";
import { useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { SkeletonText } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { canRead, type HelpRole } from "./audience.ts";
import { HelpGuideView, HelpSearch, ResultContent } from "./components";
import { focusSection, sectionAnchor } from "./anchors.ts";
import { useHelpData, useHelpValues } from "./data";
import type { HelpGuide } from "./types.ts";

export default function ContextHelpPanel({ guides: ids, onClose }: { guides: string[]; onClose: () => void }) {
  const t = useT();
  const { role } = useAuth();
  const { data, error } = useHelpData();
  const values = useHelpValues();
  const readable = useMemo(() => (data ? data.content.guides.filter((g) => canRead(role as HelpRole, g)) : []), [data, role]);
  const forScreen = ids.map((id) => readable.find((g) => g.id === id)).filter((g): g is HelpGuide => !!g);
  const [openId, setOpenId] = useState<string | null>(ids[0] ?? null);
  const top = useRef<HTMLDivElement>(null);

  if (!data) return error ? <ErrorState error={error} /> : <div className="p-4"><SkeletonText lines={5} /></div>;
  const guide = openId ? readable.find((g) => g.id === openId) : null;

  function open(id: string, section?: string) {
    setOpenId(id);
    top.current?.scrollIntoView({ block: "start" });
    if (section) window.setTimeout(() => focusSection(section), 50);
  }

  return (
    <div ref={top} className="help-root help-panel">
      {guide ? (
        <>
          <button type="button" className="help-link w-fit" onClick={() => setOpenId(null)}>
            <HelpIcon name="arrowLeft" aria-hidden="true" className="size-5" />
            {t("help.backToList")}
          </button>
          <HelpGuideView guide={guide} data={data} values={values} headingLevel={2} />
          <Link className="help-link w-fit" to={`/dashboard/help/${guide.id}`} onClick={onClose}>
            {t("help.openInHelp")}
            <HelpIcon name="chevronRight" aria-hidden="true" className="size-5" />
          </Link>
        </>
      ) : (
        <>
          <HelpSearch
            guides={readable}
            values={values}
            autoFocus
            renderResult={(r) => (
              <button type="button" className="help-result" onClick={() => open(r.guide.id, sectionAnchor(r.guide.id, r.section))}>
                <ResultContent result={r} />
              </button>
            )}
          />
          {forScreen.length ? (
            <section aria-labelledby="help-for-screen">
              <h2 id="help-for-screen" className="mb-1 text-lg font-bold">
                {t("help.forThisScreen")}
              </h2>
              <ul className="flex flex-col">
                {forScreen.map((g) => (
                  <li key={g.id}>
                    <button type="button" className="help-link w-full text-left" onClick={() => open(g.id)}>
                      <span className="flex-1">{g.title}</span>
                      <HelpIcon name="chevronRight" aria-hidden="true" className="size-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <Link className="help-link w-fit" to="/dashboard/help" onClick={onClose}>
            {t("help.allGuides")}
            <HelpIcon name="chevronRight" aria-hidden="true" className="size-5" />
          </Link>
        </>
      )}
    </div>
  );
}
