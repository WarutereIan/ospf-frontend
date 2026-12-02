/**
 * The help centre: /dashboard/help (search + topic cards) and
 * /dashboard/help/:guideId (one guide, with related guides and previous/next).
 * Also used, with `surface="public"`, for /help when signed out.
 */
import "@/i18n/ns/help";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { IconArrowLeft, IconArrowRight, IconChevronRight } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { usePageTitle } from "@/components/layout/shell-context";
import { isPathAllowedForRole } from "@/lib/route-config";
import { buttonVariants } from "@/components/ui/button";
import { SkeletonText } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { cn } from "@/lib/utils";
import { SUPPORT_PHONE, USSD_CODE, telHref } from "@/lib/config";
import { canRead, GUIDE_GROUPS, inGroup, isDeskRole, suggestionKey, type GuideGroup, type HelpRole } from "./audience.ts";
import { focusSection, HelpGuideView, HelpSearch, ResultContent, sectionAnchor } from "./components";
import { HelpIllustration } from "./illustrations";
import { useHelpData, useHelpValues, type HelpData } from "./data";
import type { HelpGuide } from "./types.ts";

export type HelpSurface = "app" | "public";

const base = (surface: HelpSurface) => (surface === "app" ? "/dashboard/help" : "/help");

/** Guides this viewer may read (public help: public guides only). */
export function useReadableGuides(data: HelpData | null, surface: HelpSurface): HelpGuide[] {
  const { role } = useAuth();
  const viewer = (surface === "public" ? null : role) as HelpRole | null;
  return useMemo(() => (data ? data.content.guides.filter((g) => canRead(viewer, g)) : []), [data, viewer]);
}

function useSuggestions(surface: HelpSurface): string[] {
  const t = useT();
  const { role } = useAuth();
  const key = surface === "public" ? "public" : suggestionKey(role as HelpRole);
  return t.dynamic(`help.suggestions.${key}`, undefined, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function Loading() {
  const t = useT();
  return (
    <div className="help-root" aria-busy="true">
      <p className="help-sr-only">{t("help.loading")}</p>
      <SkeletonText lines={6} />
    </div>
  );
}

function ResultLink({ result, surface }: { result: Parameters<typeof ResultContent>[0]["result"]; surface: HelpSurface }) {
  const hash = sectionAnchor(result.guide.id, result.section);
  return (
    <Link className="help-result" to={{ pathname: `${base(surface)}/${result.guide.id}`, hash: hash ? `#${hash}` : "" }}>
      <ResultContent result={result} />
    </Link>
  );
}

// ---------------------------------------------------------------- index

export function HelpCentrePage({ surface = "app" }: { surface?: HelpSurface }) {
  const t = useT();
  const { role } = useAuth();
  const { data, error } = useHelpData();
  const values = useHelpValues();
  const guides = useReadableGuides(data, surface);
  const suggestions = useSuggestions(surface);
  const desk = surface === "app" && isDeskRole(role as HelpRole);
  const [group, setGroup] = useState<GuideGroup>("mine");
  const title = surface === "app" ? t("help.title") : t("help.publicTitle");
  usePageTitle(title);

  if (!data) return error ? <ErrorState error={error} /> : <Loading />;
  const shown = guides.filter((g) => (desk ? inGroup(g, group, role as HelpRole) : true));
  const cats = data.content.categories.map((c) => ({ ...c, guides: shown.filter((g) => g.category === c.id) })).filter((c) => c.guides.length > 0);

  return (
    <div className="help-root flex flex-col gap-6">
      <header className="help-head">
        <div className="flex flex-col gap-4">
          <div>
            <h1 id="page-title" tabIndex={-1}>
              {title}
            </h1>
            <p className="help-lead">{surface === "app" ? t("help.lead") : t("help.publicLead")}</p>
          </div>
          <HelpSearch guides={guides} values={values} suggestions={suggestions} renderResult={(r) => <ResultLink result={r} surface={surface} />} />
        </div>
        <div className="help-head-art">
          <HelpIllustration name="hero-help" />
        </div>
      </header>

      {desk ? (
        <div className="flex flex-col gap-1">
          <label htmlFor="help-group" className="text-base font-semibold">
            {t("help.guidesFor")}
          </label>
          <select
            id="help-group"
            value={group}
            onChange={(e) => setGroup(e.target.value as GuideGroup)}
            className="min-h-12 w-full max-w-sm rounded-[0.625rem] border border-input bg-card px-3 text-base"
          >
            {GUIDE_GROUPS.map((g) => (
              <option key={g} value={g}>
                {t(g === "mine" ? "help.groups.office" : `help.groups.${g}`)}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <section aria-labelledby="help-topics">
        <h2 id="help-topics" className="help-sr-only">
          {t("help.topics")}
        </h2>
        <ul className="help-cats">
          {cats.map((c) => (
            <li key={c.id} className="help-cat" id={`topic-${c.id}`}>
              <div className="help-cat-art">
                <HelpIllustration name={c.illustration} />
              </div>
              <h2>{c.title}</h2>
              <p>{c.summary}</p>
              <ul>
                {c.guides.map((g) => (
                  <li key={g.id}>
                    <Link to={`${base(surface)}/${g.id}`}>
                      <span className="flex-1">{g.title}</span>
                      <AudienceBadge guide={g} surface={surface} />
                      <IconChevronRight aria-hidden="true" className="size-5 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {surface === "public" ? <PublicFooter /> : <Contacts />}
    </div>
  );
}

function AudienceBadge({ guide, surface }: { guide: HelpGuide; surface: HelpSurface }) {
  const t = useT();
  const { role } = useAuth();
  if (surface !== "app" || !isDeskRole(role as HelpRole)) return null;
  if (guide.audience.includes("admin")) return <span className="help-badge">{t("help.audienceAdmin")}</span>;
  return null;
}

function Contacts() {
  const t = useT();
  return (
    <section aria-labelledby="help-contacts" className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <h2 id="help-contacts" className="text-lg font-bold">
        {t("help.contacts.title")}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        {SUPPORT_PHONE ? (
          <a href={telHref(SUPPORT_PHONE)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
            {t("help.contacts.call", { phone: SUPPORT_PHONE })}
          </a>
        ) : null}
        <a href={telHref(USSD_CODE)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
          {t("help.contacts.dial", { code: USSD_CODE })}
        </a>
      </div>
    </section>
  );
}

function PublicFooter() {
  const t = useT();
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Link to="/login" className={cn(buttonVariants(), "w-full sm:w-auto")}>
        {t("help.signIn")}
      </Link>
      <Link to="/register" className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
        {t("help.howToJoin")}
      </Link>
      <a href={telHref(USSD_CODE)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
        {t("help.contacts.dial", { code: USSD_CODE })}
      </a>
    </div>
  );
}

// ---------------------------------------------------------------- one guide

/** A guide id, or an old id that should land on a guide (legacyIds). */
export function findGuide(guides: HelpGuide[], id: string): { guide: HelpGuide | null; legacy: boolean } {
  const direct = guides.find((g) => g.id === id);
  if (direct) return { guide: direct, legacy: false };
  const old = guides.find((g) => g.legacyIds?.includes(id));
  return { guide: old ?? null, legacy: !!old };
}

export function HelpGuidePage({ surface = "app" }: { surface?: HelpSurface }) {
  const t = useT();
  const { role } = useAuth();
  const { guideId = "" } = useParams();
  const { hash } = useLocation();
  const { data, error } = useHelpData();
  const values = useHelpValues();
  const guides = useReadableGuides(data, surface);
  const found = findGuide(guides, decodeURIComponent(guideId));
  const guide = found.guide;
  usePageTitle(guide?.title ?? t("help.title"));

  useEffect(() => {
    if (!guide || !hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const timer = window.setTimeout(() => focusSection(id), 50);
    return () => window.clearTimeout(timer);
  }, [guide, hash]);

  if (!data) return error ? <ErrorState error={error} /> : <Loading />;
  if (found.legacy && guide) return <Navigate to={`${base(surface)}/${guide.id}`} replace />;
  if (!guide) {
    return (
      <div className="help-root flex flex-col gap-4">
        <h1 id="page-title" tabIndex={-1} className="text-2xl font-bold">
          {t("help.notFoundTitle")}
        </h1>
        <p>{t("help.notFoundBody")}</p>
        <Link to={base(surface)} className="help-link">
          {t("help.backToGuides")}
        </Link>
      </div>
    );
  }

  const category = data.content.categories.find((c) => c.id === guide.category);
  const siblings = guides.filter((g) => g.category === guide.category);
  const at = siblings.indexOf(guide);
  const prev = at > 0 ? siblings[at - 1] : null;
  const next = at >= 0 && at < siblings.length - 1 ? siblings[at + 1] : null;
  const related = (guide.related ?? []).map((id) => guides.find((g) => g.id === id)).filter((g): g is HelpGuide => !!g);
  const viewer = surface === "public" ? null : role;
  const canOpenAction = guide.action && isPathAllowedForRole(guide.action.to, viewer) && (surface === "app" || !guide.action.to.startsWith("/dashboard"));

  const relatedNode: ReactNode = related.length ? (
    <>
      <h2>{t("help.related")}</h2>
      <ul>
        {related.map((g) => (
          <li key={g.id}>
            <Link className="help-link" to={`${base(surface)}/${g.id}`}>
              {g.title}
            </Link>
          </li>
        ))}
      </ul>
    </>
  ) : null;

  return (
    <div className="help-root">
      <nav aria-label={t("help.title")}>
        <ol className="help-crumbs">
          <li>
            <Link to={base(surface)}>{surface === "app" ? t("help.title") : t("help.publicTitle")}</Link>
          </li>
          {category ? (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link to={{ pathname: base(surface), hash: `#topic-${category.id}` }}>{category.title}</Link>
              </li>
            </>
          ) : null}
        </ol>
      </nav>
      <div className={cn("help-page", guide.steps?.length || guide.points?.length ? "has-side" : "")}>
        <div className="flex min-w-0 flex-col gap-6">
          <HelpGuideView
            guide={guide}
            data={data}
            values={values}
            headingLevel={1}
            headingId="page-title"
            action={
              canOpenAction && guide.action ? (
                <Link to={guide.action.to} className={cn(buttonVariants(), "w-full md:w-auto")}>
                  {guide.action.label}
                </Link>
              ) : null
            }
            related={relatedNode}
          />
          {prev || next ? (
            <nav className="help-pager" aria-label={category?.title}>
              {prev ? (
                <Link className="help-link" to={`${base(surface)}/${prev.id}`}>
                  <IconArrowLeft aria-hidden="true" className="size-5" />
                  <span>
                    <span className="help-sr-only">{t("help.previous")}: </span>
                    {prev.title}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link className="help-link" to={`${base(surface)}/${next.id}`}>
                  <span>
                    <span className="help-sr-only">{t("help.next")}: </span>
                    {next.title}
                  </span>
                  <IconArrowRight aria-hidden="true" className="size-5" />
                </Link>
              ) : null}
            </nav>
          ) : null}
        </div>
        <aside className="help-side" aria-label={t("help.inThisGuide")}>
          <HelpSearch guides={guides} values={values} renderResult={(r) => <ResultLink result={r} surface={surface} />} />
          <GuideOutline guide={guide} />
        </aside>
      </div>
    </div>
  );
}

function GuideOutline({ guide }: { guide: HelpGuide }) {
  const t = useT();
  const items = guide.steps ?? guide.points ?? [];
  if (!items.length) return null;
  const kind = guide.steps ? "step" : "point";
  return (
    <div>
      <h2>{t("help.inThisGuide")}</h2>
      <ol>
        {items.map((s, index) => (
          <li key={index}>
            <a className="help-link" href={`#${sectionAnchor(guide.id, { kind, index })}`} onClick={(e) => {
              e.preventDefault();
              const id = sectionAnchor(guide.id, { kind, index });
              if (id) {
                window.history.replaceState(null, "", `#${id}`);
                focusSection(id);
              }
            }}>
              {s.title}
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
