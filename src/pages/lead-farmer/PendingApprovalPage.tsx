/**
 * Lead-farmer approvals (also staff "Listing approvals"): each card shows the
 * price against the market, photos, the member with a call link, and stacked
 * full-width buttons (Approve first, with a confirm step — the backend cannot
 * undo an approval). Return uses quick-pick reasons. "Done today" lists what
 * this reviewer approved and returned today (GET /marketplace/listings/reviewed-by-me);
 * an older backend without it falls back to today's approvals + returns from this phone.
 */
import { useEffect, useMemo, useState } from "react";
import { IconBuildingWarehouse, IconCheck, IconClipboardCheck, IconLoader2, IconMapPin, IconPhone, IconPhoto, IconCalendarEvent } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { telHref } from "@/lib/config";
import { setNavBadge } from "@/lib/nav-badges";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";
import { getImageFullUrl } from "@/services/uploadService";
import {
  approveListing,
  getActiveListings,
  getPendingApprovals,
  getReviewedSince,
  personName,
  returnListing,
  RETURN_REASON_CODES,
  type PendingListing,
  type ReturnReasonCode,
} from "@/services/farmerService";
import { actionError, isTodayInNairobi, useGradeText, useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import { isUngraded } from "@/lib/grade";
import { nairobiToday } from "@/lib/format";
import { useVarietyLabel as useOpsVarietyLabel } from "@/components/ops/kit";
import { priceGap } from "@/components/farmer/prices";
import { PhotoViewer } from "@/components/media/PhotoViewer";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/farmer";
import "@/i18n/ns/ops";

/** Staff and admins check every farmer's listings on a desk screen (wider layout, their own words). */
function useIsDesk() {
  const { role } = useAuth();
  return role === "staff" || role === "admin";
}

/** Variety names: staff see the full desk names ("SPK004 (Vitaa)"), farmers the catalog names. */
function useListingVariety() {
  const farmer = useVarietyLabel();
  const desk = useOpsVarietyLabel();
  return useIsDesk() ? desk : farmer;
}

/** The farmer's group, when the server sends it (fix round); undefined = not sent at all. */
function groupNameOf(listing: PendingListing): string | null | undefined {
  const l = listing as PendingListing & {
    farmerGroup?: { name?: string } | null;
    farmer?: { farmerGroup?: { name?: string } | null; profile?: { farmerGroup?: { name?: string } | null } | null } | null;
  };
  const g = l.farmerGroup !== undefined ? l.farmerGroup : l.farmer?.farmerGroup !== undefined ? l.farmer?.farmerGroup : l.farmer?.profile?.farmerGroup;
  if (g === undefined) return undefined;
  return g?.name ?? null;
}

type Tab = "pending" | "done";

interface ReturnedRecord {
  id: string;
  variety: string;
  quantity: number;
  pricePerKg: number;
  farmerName: string;
  reasons: ReturnReasonCode[];
  comment: string;
  at: string;
}

const returnsKey = (userId: string) => `ofsp_lead_returns_v1:${userId}`;

function readReturns(userId: string | undefined): ReturnedRecord[] {
  if (!userId) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(returnsKey(userId)) ?? "[]") as ReturnedRecord[];
    return Array.isArray(raw) ? raw.filter((r) => isTodayInNairobi(r.at)) : [];
  } catch {
    return [];
  }
}

function writeReturns(userId: string | undefined, list: ReturnedRecord[]) {
  if (!userId) return;
  try {
    localStorage.setItem(returnsKey(userId), JSON.stringify(list.filter((r) => isTodayInNairobi(r.at))));
  } catch {
    /* storage unavailable: "Done today" just won't remember returns */
  }
}

function PriceVsMarket({ price, market }: { price: number; market: number | null | undefined }) {
  const t = useT();
  const f = useFormat();
  if (!market) return <p className="text-base text-muted-foreground">{t("farmer.approvals.marketNone")}</p>;
  const diff = Math.round((price - market) * 100) / 100;
  const words =
    Math.abs(diff) < 0.5
      ? t("farmer.approvals.same")
      : diff > 0
        ? t("farmer.approvals.above", { diff: f.money(diff) })
        : t("farmer.approvals.below", { diff: f.money(Math.abs(diff)) });
  return (
    <p className="text-base">
      {t("farmer.approvals.market", { price: f.pricePerKg(market) })}
      {" · "}
      <span className={cn("font-semibold", priceGap(price, market) ? "text-warning-ink" : "text-foreground")}>{words}</span>
    </p>
  );
}

function ApprovalCard({
  listing,
  onApprove,
  onReturn,
}: {
  listing: PendingListing;
  onApprove: () => Promise<void>;
  onReturn: (preset?: ReturnReasonCode[]) => void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useListingVariety();
  const desk = useIsDesk();
  const gradeText = useGradeText();
  const group = groupNameOf(listing);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = personName(listing.farmer) || t("common.roles.farmer");
  const phone = listing.farmer?.phone ?? null;
  const photos = (listing.photos ?? []).filter(Boolean);
  const [viewing, setViewing] = useState<number | null>(null);
  // One place line: skip it when the centre line already says the same place.
  const centreName = listing.aggregationCenter?.name ?? "";
  const rawPlace = [listing.village, listing.ward, listing.location].filter(Boolean)[0];
  const place = rawPlace && !centreName.toLowerCase().includes(String(rawPlace).toLowerCase()) ? rawPlace : null;
  // Price far from the market (>25%): warn and make the confirm say what buyers usually pay.
  const market = listing.marketAvgPricePerKg ?? null;
  const gap = priceGap(listing.pricePerKg, market);

  const approve = async () => {
    setBusy(true);
    try {
      await onApprove();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <article
      aria-label={`${name}: ${variety(listing.variety)}`}
      className={cn("flex flex-col gap-3 rounded-xl bg-card p-4", gap ? "border-2 border-warning" : "border border-border")}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold">{name}</p>
          {desk && group !== undefined && (
            <p className="text-base text-muted-foreground">{group ? t("ops.staff.approvals.group", { group }) : t("ops.staff.approvals.noGroup")}</p>
          )}
          <p className="text-sm text-muted-foreground">{t("farmer.approvals.sent", { date: f.relativeDateTime(listing.createdAt) })}</p>
        </div>
        {phone && (
          <Button variant="outline" nativeButton={false} render={<a href={telHref(phone)} />}>
            <IconPhone aria-hidden="true" />
            {t("farmer.common.callPerson", { name: name.split(" ")[0] })}
          </Button>
        )}
      </div>

      <div>
        <p className="text-xl font-bold">
          {variety(listing.variety)}
          {!isUngraded(listing.qualityGrade) && <span className="font-semibold text-muted-foreground"> · {gradeText(listing.qualityGrade)}</span>}
        </p>
        {isUngraded(listing.qualityGrade) && <StatusChip tone="info" label={t("common.grade.ungraded")} className="mt-1" />}
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <Money amount={listing.pricePerKg} perKg size="lg" />
          <span className="text-lg font-semibold tabular-nums">{f.kg(listing.quantity)}</span>
        </p>
        <PriceVsMarket price={listing.pricePerKg} market={listing.marketAvgPricePerKg} />
        {gap && market && (
          <p className="mt-2 rounded-lg bg-warning-tint px-3 py-2 text-base font-semibold text-warning-ink">
            {t(gap.dir === "high" ? "farmer.a3.approvals.farAbove" : "farmer.a3.approvals.farBelow", { percent: gap.percent })}
          </p>
        )}
      </div>

      {photos.length > 0 ? (
        <ul aria-label={t("farmer.approvals.photos")} className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, i) => (
            <li key={`${p}-${i}`} className="shrink-0">
              <button
                type="button"
                onClick={() => setViewing(i)}
                aria-label={t("common.photoViewer.open", { current: i + 1, total: photos.length })}
                className="block rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src={getImageFullUrl(p)}
                  alt={t("farmer.approvals.photoAlt", { variety: variety(listing.variety), name })}
                  className="size-28 rounded-lg object-cover"
                  loading="lazy"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-base">
          <IconPhoto aria-hidden="true" className="size-5 text-muted-foreground" />
          {t("farmer.approvals.noPhoto")}
        </p>
      )}

      <ul className="flex flex-col gap-1 text-base">
        {listing.harvestDate && (
          <li className="flex items-start gap-2">
            <IconCalendarEvent aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            {t("farmer.produce.harvested", { date: f.date(listing.harvestDate) })}
          </li>
        )}
        {(listing.readyFrom ?? (!listing.harvestDate ? listing.expectedReadyAt : null)) && (
          <li className="flex items-start gap-2">
            <IconCalendarEvent aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            {t("farmer.approvals.ready", { date: f.date((listing.readyFrom ?? listing.expectedReadyAt)!) })}
          </li>
        )}
        {listing.aggregationCenter?.name && (
          <li className="flex items-start gap-2">
            <IconBuildingWarehouse aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            {t("farmer.produce.centre", { centre: listing.aggregationCenter.name })}
          </li>
        )}
        {place && (
          <li className="flex items-start gap-2">
            <IconMapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            {t("farmer.approvals.place", { place })}
          </li>
        )}
      </ul>
      {listing.description && <p className="text-base break-words">{listing.description}</p>}
      <PhotoViewer
        photos={photos.map((p) => ({ src: getImageFullUrl(p), alt: t("farmer.approvals.photoAlt", { variety: variety(listing.variety), name }) }))}
        index={viewing}
        onIndex={setViewing}
        onClose={() => setViewing(null)}
      />

      {confirming ? (
        <div role="group" aria-labelledby={`confirm-${listing.id}`} className={cn("flex flex-col gap-2 rounded-lg border-2 p-3", gap ? "border-warning bg-warning-tint" : "border-success")}>
          <p id={`confirm-${listing.id}`} className="text-base font-semibold">
            {gap && market
              ? t("farmer.a3.approvals.confirmFar", { price: f.pricePerKg(listing.pricePerKg), market: f.pricePerKg(market) })
              : t("farmer.approvals.approveConfirmTitle")}
          </p>
          <p className="text-base">
            {t("farmer.approvals.approveConfirmBody", {
              name,
              variety: variety(listing.variety),
              kg: f.kg(listing.quantity),
              price: f.pricePerKg(listing.pricePerKg),
            })}
          </p>
          <Button variant="success" size="lg" className="w-full" onClick={approve} disabled={busy} autoFocus>
            {busy ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
            {t("farmer.approvals.approveYes")}
          </Button>
          {gap?.dir === "high" && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setConfirming(false);
                onReturn(["PRICE_TOO_HIGH"]);
              }}
              disabled={busy}
            >
              {t("farmer.a3.approvals.returnPrice")}
            </Button>
          )}
          <Button variant="outline" className="w-full" onClick={() => setConfirming(false)} disabled={busy}>
            {t("farmer.approvals.approveCancel")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button variant="success" size="lg" className="w-full" onClick={() => setConfirming(true)}>
            <IconCheck aria-hidden="true" />
            {t("farmer.approvals.approve")}
          </Button>
          <Button variant="outline" size="lg" className="w-full" onClick={() => onReturn()}>
            {t("farmer.approvals.return")}
          </Button>
        </div>
      )}
    </article>
  );
}

function ReturnSheet({
  listing,
  preset,
  onClose,
  onReturned,
}: {
  listing: PendingListing | null;
  preset?: ReturnReasonCode[];
  onClose: () => void;
  onReturned: (record: ReturnedRecord) => void;
}) {
  const t = useT();
  const [reasons, setReasons] = useState<ReturnReasonCode[]>([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (listing) {
      setReasons(preset ?? []);
      setComment("");
      setError(null);
    }
  }, [listing, preset]);

  if (!listing) return null;
  const name = personName(listing.farmer) || t("common.roles.farmer");

  const toggle = (code: ReturnReasonCode) => {
    setError(null);
    setReasons((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  const submit = async () => {
    if (reasons.length === 0 && !comment.trim()) {
      setError(t("farmer.approvals.reasonRequired"));
      announce(t("farmer.approvals.reasonRequired"), "assertive");
      return;
    }
    setBusy(true);
    // Plain words (an older backend has only this text), plus the codes; the
    // farmer's screens show the codes in the farmer's own language.
    const words = [...reasons.map((c) => t(`farmer.approvals.reasons.${c}`)), comment.trim()].filter(Boolean).join(". ");
    try {
      await returnListing(listing.id, words, reasons);
      onReturned({
        id: listing.id,
        variety: listing.variety,
        quantity: listing.quantity,
        pricePerKg: listing.pricePerKg,
        farmerName: name,
        reasons,
        comment: comment.trim(),
        at: new Date().toISOString(),
      });
      showSuccess(t("farmer.approvals.returned", { name }));
      announce(t("farmer.approvals.returned", { name }));
      onClose();
    } catch (e) {
      showError(actionError(t, e, "farmer.approvals.returnFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.approvals.returnTitle", { name })}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.approvals.returnIntro", { name })}</p>
        <fieldset className="flex flex-col gap-2" aria-describedby={error ? "return-error" : undefined}>
          <legend className="mb-1 text-base font-semibold">{t("farmer.approvals.reasonsLabel")}</legend>
          {RETURN_REASON_CODES.map((code) => (
            <label
              key={code}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-base",
                reasons.includes(code) ? "border-primary bg-brand-orange-tint font-semibold" : "border-input/60 bg-card",
              )}
            >
              <input type="checkbox" checked={reasons.includes(code)} onChange={() => toggle(code)} className="size-5 accent-[var(--primary)]" />
              {t(`farmer.approvals.reasons.${code}`)}
            </label>
          ))}
        </fieldset>
        <Field>
          <FieldLabel>{t("farmer.approvals.commentLabel")}</FieldLabel>
          <Textarea
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              setError(null);
            }}
            rows={2}
            maxLength={1000}
          />
          <FieldDescription>{t("farmer.approvals.commentHint")}</FieldDescription>
        </Field>
        {error && (
          <p id="return-error" role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        )}
        <Button size="lg" className="w-full" onClick={submit} disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.approvals.returnSend")}
        </Button>
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("common.actions.cancel")}
        </Button>
      </div>
    </Sheet>
  );
}

interface DoneItem {
  id: string;
  kind: "approved" | "returned";
  name: string;
  variety: string;
  quantity: number;
  pricePerKg: number;
  at: string;
  reasons?: string;
}

export function PendingApprovalPage() {
  const t = useT();
  const f = useFormat();
  const variety = useListingVariety();
  const desk = useIsDesk();
  const { user, role } = useAuth();
  const [tab, setTab] = useState<Tab>("pending");
  const pending = useLoad((signal) => getPendingApprovals(signal), []);
  // Server list of today's reviews; null = older backend (fallback: today's approvals from the
  // active listings + returns remembered on this phone).
  const reviewedToday = useLoad(
    async (signal) => {
      const server = await getReviewedSince(`${nairobiToday()}T00:00:00+03:00`, signal);
      if (server) return { server, approved: [] as PendingListing[] };
      const approved = (await getActiveListings(signal)).filter((l) => l.approvedById === user?.id && isTodayInNairobi(l.approvedAt));
      return { server: null, approved };
    },
    [user?.id],
  );
  const fromServer = !!reviewedToday.data?.server;
  const [returns, setReturns] = useState<ReturnedRecord[]>(() => readReturns(user?.id));
  const [returning, setReturning] = useState<PendingListing | null>(null);
  const [returnPreset, setReturnPreset] = useState<ReturnReasonCode[] | undefined>(undefined);

  const list = useMemo(
    () => [...(pending.data ?? [])].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [pending.data],
  );

  useEffect(() => {
    if (pending.data && role === "lead_farmer") setNavBadge("leadApprovals", pending.data.length);
  }, [pending.data, role]);

  const done: DoneItem[] = useMemo(() => {
    const server = reviewedToday.data?.server;
    if (server) {
      return server.map((l) => ({
        id: `${l.decision === "RETURNED" ? "r" : "a"}-${l.id}`,
        kind: l.decision === "RETURNED" ? ("returned" as const) : ("approved" as const),
        name: l.farmerName || personName(l.farmer),
        variety: l.variety,
        quantity: l.quantity,
        pricePerKg: l.pricePerKg,
        at: l.reviewedAt,
        // `reason` already holds the quick-pick words + comment the reviewer sent.
        reasons: l.decision === "RETURNED" ? l.reason || (l.reasons ?? []).map((c) => t.dynamic(`farmer.approvals.reasons.${c}`, undefined, "")).filter(Boolean).join(". ") : undefined,
      }));
    }
    const approved: DoneItem[] = (reviewedToday.data?.approved ?? []).map((l) => ({
      id: `a-${l.id}`,
      kind: "approved",
      name: personName(l.farmer),
      variety: l.variety,
      quantity: l.quantity,
      pricePerKg: l.pricePerKg,
      at: l.approvedAt ?? l.updatedAt ?? l.createdAt,
    }));
    const returned: DoneItem[] = returns.map((r) => ({
      id: `r-${r.id}`,
      kind: "returned",
      name: r.farmerName,
      variety: r.variety,
      quantity: r.quantity,
      pricePerKg: r.pricePerKg,
      at: r.at,
      reasons: [...r.reasons.map((c) => t(`farmer.approvals.reasons.${c}`)), r.comment].filter(Boolean).join(". "),
    }));
    return [...approved, ...returned].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [reviewedToday.data, returns, t]);

  const approve = async (listing: PendingListing) => {
    try {
      await approveListing(listing.id);
      showSuccess(t("farmer.approvals.approved"));
      announce(t("farmer.approvals.approved"));
      pending.setData((prev) => prev?.filter((l) => l.id !== listing.id));
      reviewedToday.reload();
    } catch (e) {
      showError(actionError(t, e, "farmer.approvals.approveFailed"));
      pending.reload();
    }
  };

  const onReturned = (record: ReturnedRecord) => {
    const next = [record, ...returns.filter((r) => r.id !== record.id)];
    setReturns(next);
    writeReturns(user?.id, next);
    pending.setData((prev) => prev?.filter((l) => l.id !== record.id));
    if (fromServer) reviewedToday.reload();
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "pending", label: t("farmer.approvals.tabPending", { count: pending.data ? list.length : "…" }) },
    { key: "done", label: t("farmer.approvals.tabDone", { count: done.length }) },
  ];

  return (
    <div className={cn("flex w-full flex-col", !desk && "mx-auto max-w-2xl")}>
      <PageHeader
        title={desk ? t("ops.staff.approvals.title") : t("farmer.approvals.title")}
        description={desk ? t("ops.staff.approvals.description") : t("farmer.approvals.description")}
      />
      <HowDoI guides={["lead-check", "lead-approve", "lead-return"]} />
      <div role="tablist" aria-label={t("farmer.approvals.tabsLabel")} className={cn("mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-1 rounded-xl bg-muted p-1", desk && "md:max-w-lg")}>
        {tabs.map((tb) => (
          <button
            key={tb.key}
            id={`approvals-tab-${tb.key}`}
            role="tab"
            type="button"
            aria-selected={tab === tb.key}
            aria-controls={`approvals-panel-${tb.key}`}
            onClick={() => setTab(tb.key)}
            className={cn(
              "min-h-12 rounded-lg px-3 py-2 text-base leading-tight font-semibold",
              tab === tb.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div id="approvals-panel-pending" role="tabpanel" aria-labelledby="approvals-tab-pending" hidden={tab !== "pending"}>
        {pending.error && !pending.data ? (
          <ErrorState error={pending.error} message={t("farmer.common.loadFailed")} onRetry={pending.reload} />
        ) : !pending.data ? (
          <SkeletonList count={2} />
        ) : list.length === 0 ? (
          <EmptyState icon={IconClipboardCheck} title={t("farmer.approvals.emptyTitle")} description={desk ? t("ops.staff.approvals.emptyBody") : t("farmer.approvals.emptyBody")} />
        ) : (
          <ul aria-label={t("farmer.approvals.listLabel")} className={cn("flex flex-col gap-4", desk && "md:grid md:grid-cols-2 md:items-start 2xl:grid-cols-3")}>
            {list.map((l) => (
              <li key={l.id}>
                <ApprovalCard
                  listing={l}
                  onApprove={() => approve(l)}
                  onReturn={(preset) => {
                    setReturnPreset(preset);
                    setReturning(l);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div id="approvals-panel-done" role="tabpanel" aria-labelledby="approvals-tab-done" hidden={tab !== "done"}>
        {reviewedToday.error && !reviewedToday.data && (
          <ErrorState error={reviewedToday.error} message={t("farmer.common.loadFailed")} onRetry={reviewedToday.reload} className="mb-3" />
        )}
        {done.length === 0 ? (
          reviewedToday.loading && !reviewedToday.data ? (
            <SkeletonList count={1} />
          ) : (
            <EmptyState title={t("farmer.approvals.doneEmpty")} offlineAware={false} />
          )
        ) : (
          <ul aria-label={t("farmer.approvals.doneLabel")} className={cn("flex flex-col gap-3", desk && "md:grid md:grid-cols-2 2xl:grid-cols-3")}>
            {done.map((d) => (
              <li key={d.id} className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base font-bold">{d.name}</p>
                  <StatusChip
                    tone={d.kind === "approved" ? ("success" as const) : ("warning" as const)}
                    label={d.kind === "approved" ? t("farmer.approvals.doneApproved") : t("farmer.approvals.doneReturned")}
                  />
                </div>
                <p className="text-base">
                  {variety(d.variety)} · {f.kg(d.quantity)} · {f.pricePerKg(d.pricePerKg)}
                </p>
                {d.reasons && <p className="text-base text-muted-foreground">{d.reasons}</p>}
                <p className="text-sm text-muted-foreground">{t("farmer.approvals.doneAt", { time: f.time(d.at) })}</p>
              </li>
            ))}
          </ul>
        )}
        {!fromServer && returns.length > 0 && <p className="mt-3 text-sm text-muted-foreground">{t("farmer.approvals.doneLocalNote")}</p>}
      </div>

      <ReturnSheet listing={returning} preset={returnPreset} onClose={() => setReturning(null)} onReturned={onReturned} />
    </div>
  );
}
