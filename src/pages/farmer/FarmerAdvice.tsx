/**
 * Advice: advisories targeted at the farmer (GET /advisories/mine, §5) and the
 * on-farm sorting guide.
 */
import { IconBulb, IconCheck, IconChevronDown } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useFormat, useT } from "@/i18n";
import { USSD_CODE } from "@/lib/config";
import { getMyAdvisories } from "@/services/farmerService";
import { useLoad } from "@/components/farmer/farmer-utils";
import "@/i18n/ns/farmer";

const GUIDE_STEPS = ["damaged", "spoiled", "small", "large", "pests", "clean", "shade"] as const;

function SortingGuide() {
  const t = useT();
  return (
    <details className="group rounded-xl border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-lg font-bold">{t("farmer.advice.guideTitle")}</span>
          <span className="block text-base text-muted-foreground">{t("farmer.advice.guideIntro")}</span>
        </span>
        <IconChevronDown aria-hidden="true" className="size-6 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
        <ol className="flex flex-col gap-3">
          {GUIDE_STEPS.map((s, i) => (
            <li key={s} className="flex items-start gap-3 text-base">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-orange-tint font-bold text-foreground">{i + 1}</span>
              <span className="pt-1">{t(`farmer.advice.guideSteps.${s}`)}</span>
            </li>
          ))}
        </ol>
        <div>
          <h3 className="mb-2 text-base font-semibold">{t("farmer.advice.gradesTitle")}</h3>
          <ul className="flex flex-col gap-2">
            {(["gradeA", "gradeB", "gradeC"] as const).map((g) => (
              <li key={g} className="flex items-start gap-2 text-base">
                <IconCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
                {t(`farmer.advice.${g}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}

export function FarmerAdvice() {
  const t = useT();
  const f = useFormat();
  const { data, error, loading, reload } = useLoad((signal) => getMyAdvisories(signal), []);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.advice.title")} description={t("farmer.advice.description")} />
      <div className="flex flex-col gap-6">
        {error && !data ? (
          <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
        ) : !data ? (
          loading && <SkeletonList count={2} />
        ) : data.length === 0 ? (
          <EmptyState icon={IconBulb} title={t("farmer.advice.emptyTitle")} description={t("farmer.advice.emptyBody", { code: USSD_CODE })} />
        ) : (
          <ul aria-label={t("farmer.advice.listLabel")} className="flex flex-col gap-3">
            {data.map((a) => (
              <li key={a.id}>
                <article className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {a.type && (
                      <span className="rounded-full bg-info-tint px-3 py-1 font-semibold text-info-ink">
                        {t.dynamic(`farmer.advice.types.${a.type.toUpperCase()}`, undefined, t("farmer.advice.types.GENERAL"))}
                      </span>
                    )}
                    <time dateTime={a.createdAt}>{f.date(a.createdAt)}</time>
                  </div>
                  <h2 className="text-lg leading-snug font-bold">{a.title}</h2>
                  <p className="text-base whitespace-pre-line">{a.message}</p>
                </article>
              </li>
            ))}
          </ul>
        )}
        <SortingGuide />
      </div>
    </div>
  );
}
