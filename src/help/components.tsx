/**
 * Help building blocks, shared by the help centre, the "How do I…?" panel and
 * the public help: inline text, figures (annotated screenshots, drawings, USSD
 * screens), callouts, a whole guide and the search box. Each surface decides
 * how a guide is linked (a route, or a view inside the panel) through props.
 */
import "@/i18n/ns/help";
import "./help.css";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { IconAlertTriangle, IconBulb, IconInfoCircle, IconSearch, IconX } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { HelpIllustration } from "./illustrations";
import { UssdScreen } from "./ussd";
import { shotUrl, type HelpData } from "./data";
import { buildHelpIndex, searchHelp, type HelpResult } from "./search.ts";
import { HELP_SEARCH_OPTIONS } from "./search-options.ts";
import type { HelpCallout, HelpFigure, HelpGuide, HelpValues } from "./types.ts";

// ---------------------------------------------------------------- text

/** **Label**, *term*, (n) and {{value}} as React (text only, never markup). */
export function HelpText({ text, values = {} }: { text: string; values?: HelpValues }) {
  const t = useT();
  const filled = text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ""));
  const parts: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\((\d)\)/g;
  let last = 0;
  for (const m of filled.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(filled.slice(last, at));
    if (m[0].startsWith("**")) {
      parts.push(
        <strong key={at} className="help-ui">
          {m[1]}
        </strong>,
      );
    } else if (m[0].startsWith("*")) {
      parts.push(<em key={at}>{m[2]}</em>);
    } else {
      parts.push(
        <span key={at} className="help-mark-ref" role="img" aria-label={t("help.markLabel", { n: m[3] })}>
          {m[3]}
        </span>,
      );
    }
    last = at + m[0].length;
  }
  if (last < filled.length) parts.push(filled.slice(last));
  return <>{parts}</>;
}

function Paragraphs({ body, values }: { body: string[]; values?: HelpValues }) {
  return (
    <>
      {body.map((p, i) => (
        <p key={i}>
          <HelpText text={p} values={values} />
        </p>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- figures

export function HelpFigureView({ figure, data, className = "", eager = false }: { figure: HelpFigure; data: HelpData; className?: string; eager?: boolean }) {
  const t = useT();
  const caption = figure.caption ? (
    <figcaption>
      <HelpText text={figure.caption} />
    </figcaption>
  ) : null;

  if (figure.kind === "illustration") {
    return (
      <figure className={`help-figure help-figure-ill ${className}`.trim()}>
        <div className="help-ill" role={figure.alt ? "img" : undefined} aria-label={figure.alt || undefined}>
          <HelpIllustration name={figure.name} />
        </div>
        {caption}
      </figure>
    );
  }

  if (figure.kind === "ussd") {
    const text = data.ussd[figure.screen];
    return (
      <figure className={`help-figure help-figure-ussd ${className}`.trim()}>
        {text ? <UssdScreen text={text} label={t("help.ussdScreen")} reply={t("help.ussdReply")} send={t("help.ussdSend")} /> : <p className="help-figure-missing">{figure.alt}</p>}
        {caption}
      </figure>
    );
  }

  const shot = data.shots[figure.id];
  const src = shot ? shotUrl(shot.src) : undefined;
  // A screenshot not made yet: say what it would show, don't break.
  if (!shot || !src) {
    return figure.alt ? <p className={`help-figure-missing ${className}`.trim()}>{t("help.pictureMissing", { alt: figure.alt })}</p> : null;
  }
  return (
    <figure className={`help-figure help-figure-shot ${className}`.trim()} style={shot.width < shot.height ? { maxWidth: "20rem" } : undefined}>
      <div className="help-shot">
        <img src={src} width={shot.width} height={shot.height} alt={figure.alt} loading={eager ? "eager" : "lazy"} decoding="async" />
        {shot.marks.map((m) => (
          <Fragment key={m.n}>
            <span className="help-shot-box" aria-hidden="true" style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }} />
            <span className="help-shot-mark" aria-hidden="true" style={{ left: `${m.x}%`, top: `${m.y}%` }}>
              {m.n}
            </span>
          </Fragment>
        ))}
      </div>
      {caption}
    </figure>
  );
}

/** A wide (desk) screenshot is shown full width under the text. */
function isWide(figure: HelpFigure | undefined, data: HelpData): boolean {
  if (figure?.kind !== "shot") return false;
  const s = data.shots[figure.id];
  return !!s && s.width > s.height * 1.3;
}

// ---------------------------------------------------------------- callouts

const CALLOUT_ICON = { tip: IconBulb, warning: IconAlertTriangle, note: IconInfoCircle } as const;

export function HelpCalloutView({ callout, values }: { callout: HelpCallout; values?: HelpValues }) {
  const t = useT();
  const Icon = CALLOUT_ICON[callout.tone];
  return (
    <aside className={`help-callout is-${callout.tone}`}>
      <Icon aria-hidden="true" className="help-callout-icon" />
      <p>
        <span className="help-callout-label">{t(`help.callout.${callout.tone}`)}: </span>
        <HelpText text={callout.text} values={values} />
      </p>
    </aside>
  );
}

// ---------------------------------------------------------------- a guide

/** Id of a step or answer inside a guide, for links from search. */
export function sectionAnchor(guideId: string, section: { kind: "step" | "point"; index: number } | null): string | undefined {
  return section ? `${guideId}-${section.kind}-${section.index + 1}` : undefined;
}

export function UssdKeys() {
  const t = useT();
  const rows: Array<[string, string]> = [
    ["98", t("help.ussdKeys.back")],
    ["99", t("help.ussdKeys.main")],
    ["6", t("help.ussdKeys.more")],
    ["0", t("help.ussdKeys.exit")],
  ];
  return (
    <table>
      <caption>{t("help.ussdKeys.title")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("help.ussdKeys.key")}</th>
          <th scope="col">{t("help.ussdKeys.does")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td>
              <strong>{k}</strong>
            </td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function HelpGuideView({
  guide,
  data,
  values,
  headingLevel = 1,
  action,
  related,
  showTitle = true,
  className = "",
  headingId,
}: {
  guide: HelpGuide;
  data: HelpData;
  values?: HelpValues;
  headingLevel?: 1 | 2 | 3;
  action?: ReactNode;
  related?: ReactNode;
  showTitle?: boolean;
  className?: string;
  /** Id for the guide's heading (the app focuses #page-title after navigation). */
  headingId?: string;
}) {
  const t = useT();
  const H = (`h${headingLevel}` as "h1" | "h2" | "h3");
  const Sub = (`h${headingLevel + 1}` as "h2" | "h3" | "h4");
  const autoId = `${useId()}-title`;
  const titleId = headingId ?? autoId;
  return (
    <article className={`help-guide ${className}`.trim()} aria-labelledby={showTitle ? titleId : undefined}>
      {showTitle ? (
        <header className="help-guide-head">
          <div>
            <H id={titleId} className="help-guide-title" tabIndex={-1}>
              {guide.title}
            </H>
            <p className="help-guide-summary">
              <HelpText text={guide.summary} values={values} />
            </p>
          </div>
          {guide.hero ? <HelpFigureView figure={guide.hero} data={data} className="help-guide-hero" eager /> : null}
        </header>
      ) : null}

      {guide.intro?.length ? (
        <div className="help-guide-intro">
          <Paragraphs body={guide.intro} values={values} />
        </div>
      ) : null}

      {guide.steps?.length ? (
        <ol className="help-steps">
          {guide.steps.map((step, index) => (
            <li
              key={index}
              id={sectionAnchor(guide.id, { kind: "step", index })}
              className={["help-step", step.figure ? "has-figure" : "", isWide(step.figure, data) ? "is-wide" : ""].filter(Boolean).join(" ")}
              tabIndex={-1}
            >
              <span className="help-step-n" aria-hidden="true">
                {index + 1}
              </span>
              <div className="help-step-text">
                <Sub className="help-step-title">
                  <span className="help-sr-only">{t("help.stepOf", { n: index + 1 })}: </span>
                  {step.title}
                </Sub>
                <Paragraphs body={step.body} values={values} />
              </div>
              {step.figure ? <HelpFigureView figure={step.figure} data={data} className="help-step-figure" eager={index === 0} /> : null}
            </li>
          ))}
        </ol>
      ) : null}

      {guide.points?.length ? (
        <div className="help-steps">
          {guide.points.map((point, index) => (
            <section
              key={index}
              id={sectionAnchor(guide.id, { kind: "point", index })}
              className={["help-point", point.figure ? "has-figure" : "", isWide(point.figure, data) ? "is-wide" : ""].filter(Boolean).join(" ")}
              tabIndex={-1}
            >
              <div className="help-point-text">
                <Sub className="help-point-title">{point.title}</Sub>
                <Paragraphs body={point.body} values={values} />
              </div>
              {point.figure ? <HelpFigureView figure={point.figure} data={data} className="help-point-figure" eager={index === 0} /> : null}
            </section>
          ))}
        </div>
      ) : null}

      {guide.embed === "ussd-keys" ? (
        <div className="help-embed">
          <UssdKeys />
        </div>
      ) : null}

      {guide.callouts?.length ? (
        <div className="help-callouts">
          {guide.callouts.map((c, i) => (
            <HelpCalloutView key={i} callout={c} values={values} />
          ))}
        </div>
      ) : null}

      {action ? <p className="help-action">{action}</p> : null}
      {related ? <nav className="help-related" aria-label={t("help.related")}>{related}</nav> : null}
    </article>
  );
}

// ---------------------------------------------------------------- search

function Highlighted({ snippet }: { snippet: HelpResult["snippet"] }) {
  const parts: ReactNode[] = [];
  let last = 0;
  snippet.marks.forEach(([s, e], i) => {
    if (s > last) parts.push(snippet.text.slice(last, s));
    parts.push(<mark key={i}>{snippet.text.slice(s, e)}</mark>);
    last = e;
  });
  parts.push(snippet.text.slice(last));
  return <>{parts}</>;
}

/** The text of one search result (title, where, snippet), for the surface to wrap in a link or button. */
export function ResultContent({ result }: { result: HelpResult }) {
  const t = useT();
  return (
    <>
      <span className="help-result-title">{result.guide.title}</span>
      {result.section ? (
        <span className="help-result-where">
          {result.section.kind === "step" ? t("help.stepWhere", { n: result.section.index + 1, title: result.section.title }) : result.section.title}
        </span>
      ) : null}
      <span className="help-result-snippet">
        <Highlighted snippet={result.snippet} />
      </span>
    </>
  );
}

/**
 * Search box with results under it. Results are links or buttons (the surface
 * renders them), so they work with the keyboard and screen readers as a list.
 */
export function HelpSearch({
  guides,
  values,
  renderResult,
  suggestions = [],
  autoFocus = false,
  inputRef: outerRef,
  onQueryChange,
}: {
  guides: HelpGuide[];
  values?: HelpValues;
  renderResult: (result: HelpResult) => ReactNode;
  suggestions?: string[];
  autoFocus?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onQueryChange?: (query: string) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const ownRef = useRef<HTMLInputElement>(null);
  const inputRef = outerRef ?? ownRef;
  const inputId = useId();
  const resultsId = useId();
  const index = useMemo(() => buildHelpIndex(guides, values, HELP_SEARCH_OPTIONS), [guides, values]);
  const results = useMemo(() => searchHelp(index, query), [index, query]);
  const trimmed = query.trim();

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus, inputRef]);

  function change(next: string) {
    setQuery(next);
    onQueryChange?.(next);
  }

  const count = results.length;
  const partial = count > 0 && !results[0].complete;
  return (
    <div className="help-search" role="search">
      <label htmlFor={inputId} className="help-search-label">
        {t("help.searchLabel")}
      </label>
      <div className="help-search-box">
        <IconSearch aria-hidden="true" className="help-search-icon" />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          className="help-search-input"
          value={query}
          placeholder={t("help.searchPlaceholder")}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-controls={trimmed ? resultsId : undefined}
          aria-describedby={`${resultsId}-status`}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.preventDefault();
              e.stopPropagation();
              change("");
            } else if (e.key === "ArrowDown" && count > 0) {
              e.preventDefault();
              document.getElementById(resultsId)?.querySelector<HTMLElement>("a, button")?.focus();
            }
          }}
        />
        {query ? (
          <button
            type="button"
            className="help-search-clear"
            aria-label={t("help.clearSearch")}
            onClick={() => {
              change("");
              inputRef.current?.focus();
            }}
          >
            <IconX aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <p id={`${resultsId}-status`} className="help-sr-only" aria-live="polite">
        {trimmed ? t("help.resultsCount", { count }) : ""}
      </p>

      {!trimmed && suggestions.length > 0 ? (
        <p className="help-search-suggest">
          <span>{t("help.suggestionsLabel")}</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="help-chip"
              onClick={() => {
                change(s);
                inputRef.current?.focus();
              }}
            >
              {s}
            </button>
          ))}
        </p>
      ) : null}

      {trimmed ? (
        count === 0 ? (
          <p className="help-search-empty">{t("help.noResults", { query: trimmed })}</p>
        ) : (
          <div>
            {partial ? <p className="help-search-partial">{t("help.partial")}</p> : null}
            <ul
              id={resultsId}
              className="help-results"
              aria-label={t("help.resultsLabel")}
              onKeyDown={(e) => {
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("a, button"));
                const at = items.indexOf(document.activeElement as HTMLElement);
                if (at < 0) return;
                e.preventDefault();
                if (e.key === "ArrowUp" && at === 0) {
                  inputRef.current?.focus();
                  return;
                }
                items[Math.min(items.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
              }}
            >
              {results.map((r) => (
                <li key={r.guide.id}>{renderResult(r)}</li>
              ))}
            </ul>
          </div>
        )
      ) : null}
    </div>
  );
}

/** Scroll a step or answer into view, focus it and highlight it briefly. */
export function focusSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
  el.classList.add("is-target");
  window.setTimeout(() => el.classList.remove("is-target"), 2500);
}
