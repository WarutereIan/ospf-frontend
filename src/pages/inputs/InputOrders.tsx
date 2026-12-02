/**
 * Input provider home: new orders first (Accept / Decline right on the card), then orders in
 * progress (each card's button does the next step), then finished ones (folded). A search looks
 * through every group at once and lists what it finds in one place.
 */
import { useState } from "react";
import { useT } from "@/i18n";
import { inputApi, type InputOrderRow } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { personName } from "@/services/opsApi";
import { Section, useLoad } from "@/components/ops/kit";
import { InputOrderCard, InputOrderDialog, OPEN_STATUSES } from "@/components/ops/inputs";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

export default function InputOrders() {
  const t = useT();
  const list = useLoad(() => inputApi.orders(), []);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [search, setSearch] = useState("");
  // Search by order number, farmer name or phone (07…, 7…, +254…) or product over the loaded orders.
  const q = search.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "").replace(/^(254|0)/, "");
  const matches = (o: InputOrderRow) =>
    !q ||
    String(o.orderNumber ?? "").toLowerCase().includes(q) ||
    personName(o.farmer, "").toLowerCase().includes(q) ||
    (qDigits.length >= 3 && String(o.farmer?.phone ?? "").replace(/\D/g, "").includes(qDigits)) ||
    String(o.input?.name ?? "").toLowerCase().includes(q);
  const all = [...(list.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const fresh = all.filter((o) => o.status === "PENDING");
  const open = all.filter((o) => OPEN_STATUSES.includes(o.status));
  const unpaidDone = all.filter((o) => o.status === "COMPLETED" && o.paymentStatus === "PENDING");
  const done = all.filter((o) => !OPEN_STATUSES.includes(o.status) && o.status !== "PENDING" && !unpaidDone.includes(o));
  // Search results keep the same order of importance: new, in progress, finished.
  const found = q ? [...fresh, ...open, ...unpaidDone, ...done].filter(matches) : [];
  const selected = all.find((o) => o.id === openId) ?? null;

  const replace = (o: InputOrderRow) => list.setData((prev) => prev?.map((x) => (x.id === o.id ? o : x)));
  const card = (o: InputOrderRow) => (
    <li key={o.id}>
      <InputOrderCard order={o} onOpen={() => setOpenId(o.id)} onChanged={replace} />
    </li>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.inputs.orders.title")} />
      <HowDoI guides={["input-orders"]} />
      <Field>
        <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.inputs.orders.searchPlaceholder")} />
      </Field>
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <SkeletonList count={3} />
      ) : q ? (
        <Section id="found" title={t("ops.inputs.orders.results")} count={found.length}>
          {found.length === 0 ? (
            <EmptyState title={t("ops.inputs.orders.noMatch")} offlineAware={false} />
          ) : (
            <ul className="flex flex-col gap-3">{found.slice(0, 50).map(card)}</ul>
          )}
        </Section>
      ) : (
        <>
          <Section id="new" title={t("ops.inputs.orders.new")} count={fresh.length}>
            {fresh.length === 0 ? (
              <EmptyState title={t("ops.inputs.orders.noNew")} description={t("ops.inputs.orders.noNewBody")} />
            ) : (
              <ul className="flex flex-col gap-3">{fresh.map(card)}</ul>
            )}
          </Section>
          {(open.length > 0 || unpaidDone.length > 0) && (
            <Section id="open" title={t("ops.inputs.orders.inProgress")} count={open.length + unpaidDone.length}>
              <ul className="flex flex-col gap-3">{[...open, ...unpaidDone].map(card)}</ul>
            </Section>
          )}
          {done.length > 0 && (
            <Section
              id="done"
              title={t("ops.inputs.orders.done")}
              count={done.length}
              action={
                <Button variant="ghost" className="max-w-full whitespace-normal" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
                  {showDone ? t("ops.inputs.orders.hide") : t("ops.inputs.orders.show")}
                </Button>
              }
            >
              {showDone && <ul className="flex flex-col gap-3">{done.slice(0, 30).map(card)}</ul>}
            </Section>
          )}
        </>
      )}
      {selected && <InputOrderDialog key={selected.id} order={selected} onClose={() => setOpenId(null)} onChanged={replace} />}
    </div>
  );
}
