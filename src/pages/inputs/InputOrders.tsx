/**
 * Input provider home: new orders first (Accept / Decline on the card), then
 * orders in progress (the dialog keeps the next step and "Mark paid" pinned).
 */
import { useState } from "react";
import { useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { inputApi, type InputOrderRow } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { personName } from "@/services/opsApi";
import { InlineError, Section, useErrorText, useLoad } from "@/components/ops/kit";
import { InputOrderCard, InputOrderDialog, OPEN_STATUSES } from "@/components/ops/inputs";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

export default function InputOrders() {
  const t = useT();
  const errorText = useErrorText();
  const list = useLoad(() => inputApi.orders(), []);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [search, setSearch] = useState("");
  // Search by order number, farmer name or phone (07…, 7…, +254…) over the loaded orders.
  const q = search.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "").replace(/^(254|0)/, "");
  const matches = (o: InputOrderRow) =>
    !q ||
    String(o.orderNumber ?? "").toLowerCase().includes(q) ||
    personName(o.farmer, "").toLowerCase().includes(q) ||
    (qDigits.length >= 3 && String(o.farmer?.phone ?? "").replace(/\D/g, "").includes(qDigits)) ||
    String(o.input?.name ?? "").toLowerCase().includes(q);
  const orders = [...(list.data ?? [])].filter(matches).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const fresh = orders.filter((o) => o.status === "PENDING");
  const open = orders.filter((o) => OPEN_STATUSES.includes(o.status));
  const unpaidDone = orders.filter((o) => o.status === "COMPLETED" && o.paymentStatus === "PENDING");
  const done = orders.filter((o) => !OPEN_STATUSES.includes(o.status) && o.status !== "PENDING" && !unpaidDone.includes(o));
  const selected = orders.find((o) => o.id === openId) ?? null;

  const replace = (o: InputOrderRow) => list.setData((prev) => prev?.map((x) => (x.id === o.id ? o : x)));
  const quick = async (o: InputOrderRow, status: "ACCEPTED" | "REJECTED") => {
    setBusyId(o.id);
    setError(null);
    try {
      const { order } = await inputApi.update(o.id, { status });
      const msg = status === "ACCEPTED" ? t("ops.inputs.orders.accepted") : t("ops.inputs.orders.declined");
      showSuccess(msg);
      announce(msg);
      replace({ ...o, ...order, farmer: order.farmer ?? o.farmer, input: order.input ?? o.input });
      if (status === "ACCEPTED") setOpenId(o.id);
    } catch (e) {
      setError(errorText(e, "ops.inputs.orders.updateFailed"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.inputs.orders.title")} />
      <HowDoI guides={["input-orders"]} />
      <Field>
        <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.inputs.orders.searchPlaceholder")} />
      </Field>
      <InlineError>{error}</InlineError>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <SkeletonList count={3} />
      ) : (
        <>
          <Section id="new" title={t("ops.inputs.orders.new")} count={fresh.length}>
            {fresh.length === 0 ? (
              q ? (
                <EmptyState title={t("ops.inputs.orders.noMatch")} offlineAware={false} />
              ) : (
                <EmptyState title={t("ops.inputs.orders.noNew")} description={t("ops.inputs.orders.noNewBody")} />
              )
            ) : (
              <ul className="flex flex-col gap-3">
                {fresh.map((o) => (
                  <li key={o.id}>
                    <InputOrderCard
                      order={o}
                      busy={busyId === o.id}
                      onOpen={() => setOpenId(o.id)}
                      onAccept={() => quick(o, "ACCEPTED")}
                      onDecline={() => setOpenId(o.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Section>
          {(open.length > 0 || unpaidDone.length > 0) && (
            <Section id="open" title={t("ops.inputs.orders.inProgress")} count={open.length + unpaidDone.length}>
              <ul className="flex flex-col gap-3">
                {[...open, ...unpaidDone].map((o) => (
                  <li key={o.id}>
                    <InputOrderCard order={o} onOpen={() => setOpenId(o.id)} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {done.length > 0 && (
            <Section
              id="done"
              title={t("ops.inputs.orders.done")}
              count={done.length}
              action={
                <Button variant="ghost" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
                  {showDone ? t("ops.inputs.orders.hide") : t("ops.inputs.orders.show")}
                </Button>
              }
            >
              {(showDone || !!q) && (
                <ul className="flex flex-col gap-3">
                  {done.slice(0, 30).map((o) => (
                    <li key={o.id}>
                      <InputOrderCard order={o} onOpen={() => setOpenId(o.id)} />
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
        </>
      )}
      {selected && <InputOrderDialog key={selected.id} order={selected} onClose={() => setOpenId(null)} onChanged={replace} />}
    </div>
  );
}
