/**
 * Public batch page (/verify?q=CODE, also ?batch=): opened from a bag label's QR code, a receipt or
 * a shared link. No sign-in. Shows only public facts — variety, grade, kg, the farmer's public
 * name, the centre, dates, receipt number and what happened to the batch — never placeholders.
 * A form looks up another code; a link goes back to the app (or the home page when signed out).
 */
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { IconArrowLeft, IconCircleCheck, IconSearch } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { homePathForRole } from "@/lib/navigation";
import { getBatchTraceability, normalizeBatch, type BatchView } from "@/services/traceabilityService";
import { AuthShell } from "@/pages/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { Fact, Facts, OpsCard, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import "@/i18n/ns/ops";

export function VerifyBatchPage() {
  const t = useT();
  const { isAuthenticated, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") || params.get("batch") || "").trim();
  const batch = useLoad(async () => (q ? normalizeBatch(await getBatchTraceability(q)) : null), [q], !!q);
  const back = isAuthenticated && user ? { to: homePathForRole(user.role), label: t("ops.verify.backToApp") } : { to: "/", label: t("ops.verify.backHome") };

  return (
    <AuthShell
      title={batch.data ? t("ops.verify.titleFound", { code: batch.data.code }) : t("ops.verify.title")}
      description={t("ops.verify.description")}
      footer={
        <Link to={back.to} className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">
          <IconArrowLeft aria-hidden="true" className="size-5" />
          {back.label}
        </Link>
      }
    >
      <LookupForm key={q} initial={q} onLookup={(next) => setParams({ q: next })} />

      {!q ? null : batch.error ? (
        <ErrorState error={batch.error} onRetry={batch.reload} />
      ) : batch.loading && batch.data === undefined ? (
        <SkeletonText lines={6} />
      ) : batch.data === null ? (
        <EmptyState title={t("ops.verify.notFound", { code: q })} description={t("ops.verify.notFoundBody")} offlineAware={false} />
      ) : batch.data ? (
        <BatchDetails b={batch.data} />
      ) : null}
    </AuthShell>
  );
}

/** Batch code form (remounted per looked-up code, so it starts with that code). */
function LookupForm({ initial, onLookup }: { initial: string; onLookup: (code: string) => void }) {
  const t = useT();
  const [code, setCode] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = code.trim();
    if (next) onLookup(next);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3" role="search" aria-label={t("ops.verify.searchLabel")}>
      <Field>
        <FieldLabel>{t("ops.verify.codeLabel")}</FieldLabel>
        <Input value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" placeholder="KNG-0212-07" className="text-lg font-semibold tracking-wide" />
        <FieldDescription>{t("ops.verify.codeHint")}</FieldDescription>
      </Field>
      <Button type="submit" className="w-full sm:w-auto sm:self-start">
        <IconSearch aria-hidden="true" />
        {t("ops.verify.check")}
      </Button>
    </form>
  );
}

function BatchDetails({ b }: { b: BatchView }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const day = (iso: string) => f.date(iso);
  return (
    <section aria-labelledby="batch-h" className="flex flex-col gap-4">
      <OpsCard as="article">
        <div className="flex flex-col gap-1">
          <p id="batch-h" className="flex items-center gap-2 text-base font-semibold text-success-ink">
            <IconCircleCheck aria-hidden="true" className="size-5" />
            {t("ops.verify.foundLine")}
          </p>
          <p className="text-3xl font-bold tracking-wider break-all">{b.code}</p>
        </div>
        <Facts>
          {(b.varietyLabel || b.variety) && <Fact label={t("ops.common.variety.label")}>{b.varietyLabel || variety(b.variety)}</Fact>}
          {b.grade && <Fact label={t("ops.aggregation.stockIn.grade")}>{grade(b.grade)}</Fact>}
          {b.kg > 0 && <Fact label={t("ops.verify.weight")}>{f.kg(b.kg)}</Fact>}
          {b.farmer && <Fact label={t("ops.common.farmer")}>{b.farmer}</Fact>}
          {b.centre && <Fact label={t("ops.verify.centre")}>{b.centre}</Fact>}
          {b.receivedAt && <Fact label={t("ops.verify.received")}>{day(b.receivedAt)}</Fact>}
          {b.harvestDate && <Fact label={t("ops.verify.harvested")}>{day(b.harvestDate)}</Fact>}
          {b.receipt && <Fact label={t("ops.verify.receipt")}>{b.receipt}</Fact>}
        </Facts>
      </OpsCard>
      {b.events.length > 0 && (
        <section aria-labelledby="events-h" className="flex flex-col gap-2">
          <h2 id="events-h" className="text-lg font-bold">
            {t("ops.verify.history")}
          </h2>
          <ol className="flex flex-col gap-0 border-l-2 border-primary/40 pl-4">
            {b.events.map((e, i) => (
              <li key={`${e.type}-${e.at}-${i}`} className="relative pb-4 last:pb-0">
                <span aria-hidden="true" className="absolute top-1.5 -left-[1.4rem] size-3 rounded-full bg-primary" />
                <p className="text-base font-semibold">{t.dynamic(`ops.verify.events.${e.type}`, undefined, t("ops.verify.events.OTHER"))}</p>
                <p className="text-sm text-muted-foreground">{[f.date(e.at), e.place].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className="text-sm text-muted-foreground">{t("ops.verify.publicOnly")}</p>
    </section>
  );
}
