/**
 * Bulk farmer upload: template → choose file → preview (dry run: nothing is
 * created, every row error listed) → create. When the server cannot preview,
 * the screen says so and asks before creating anything.
 */
import { useState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { staffApi, type BulkResult } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InlineError, OpsDialog, displayPhone, useErrorText } from "@/components/ops/kit";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import "@/i18n/ns/ops";

// Same header as the server's template (UsersService.BULK_FARMERS_CSV_HEADER). `password` is an
// optional extra column; a blank one means a password is made and sent by SMS.
const TEMPLATE_HEADER = "first_name,last_name,gender,phone,email,county,subcounty,ward,village,farmer_group";
// One example row with a number that is not a real account. Location names must match Locations.
const TEMPLATE_EXAMPLE = "Jane,Mwikali,F,0711000111,,Machakos,Kangundo,Kangundo North,,";

type Detail = NonNullable<BulkResult["details"]>[number] & {
  ok?: boolean;
  location?: { county?: string | null; subCounty?: string | null; ward?: string | null; village?: string | null } | null;
};

/** "Ward not found: "Kangndo". Did you mean Kangundo North?" → the problem and the suggestion apart. */
function splitSuggestion(message: string): { problem: string; suggestion: string | null } {
  const m = message.match(/(Did you mean[^?]*\?)/i);
  if (!m) return { problem: message, suggestion: null };
  return { problem: message.replace(m[1], "").trim(), suggestion: m[1] };
}

function RowErrors({ result }: { result: BulkResult }) {
  const t = useT();
  const rows = (result.details ?? []).filter((d) => d.status !== "created" && d.status !== "valid");
  const errors = rows.length
    ? rows.map((d) => ({ row: d.row, who: [d.name, d.phone ? displayPhone(d.phone) : ""].filter(Boolean).join(" · "), messages: d.messages?.length ? d.messages : [d.message] }))
    : (result.errors ?? []).map((e) => ({ row: e.row, who: "", messages: [e.message] }));
  if (errors.length === 0) return null;
  return (
    <div className="rounded-xl border border-border">
      <Table label={t("ops.staff.bulk.problems")}>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t("ops.staff.bulk.row")}</TableHead>
            <TableHead scope="col">{t("ops.staff.bulk.who")}</TableHead>
            <TableHead scope="col">{t("ops.staff.bulk.problem")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {errors.map((e, i) => (
            <TableRow key={`${e.row}-${i}`}>
              <TableCell className="text-base tabular-nums">{e.row}</TableCell>
              <TableCell className="text-base whitespace-normal">{e.who}</TableCell>
              <TableCell className="min-w-64 text-base whitespace-normal break-words">
                <ul className="flex flex-col gap-1">
                  {e.messages.map((m, j) => {
                    const { problem, suggestion } = splitSuggestion(m);
                    return (
                      <li key={j}>
                        {problem}
                        {suggestion && <span className="block font-semibold text-info-ink">{suggestion}</span>}
                      </li>
                    );
                  })}
                </ul>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** The rows that will be created (dry run) or were created. */
function ReadyRows({ result, created }: { result: BulkResult; created: boolean }) {
  const t = useT();
  const rows = ((result.details ?? []) as Detail[]).filter((d) => d.ok ?? (d.status === "valid" || d.status === "created"));
  if (rows.length === 0) return null;
  const place = (d: Detail) => [d.location?.village, d.location?.ward, d.location?.subCounty, d.location?.county].filter(Boolean).join(", ");
  const title = created ? t("ops.staff.bulk.createdRows") : t("ops.staff.bulk.readyRows");
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-base font-bold">{title}</h3>
      <div className="rounded-xl border border-border">
        <Table label={title}>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t("ops.staff.bulk.row")}</TableHead>
              <TableHead scope="col">{t("ops.staff.bulk.who")}</TableHead>
              <TableHead scope="col">{t("ops.staff.bulk.groupAndPlace")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((d) => (
              <TableRow key={d.row}>
                <TableCell className="text-base tabular-nums">{d.row}</TableCell>
                <TableCell className="text-base whitespace-normal">{[d.name, d.phone ? displayPhone(d.phone) : ""].filter(Boolean).join(" · ")}</TableCell>
                <TableCell className="text-base whitespace-normal">{[d.farmerGroup?.name, place(d)].filter(Boolean).join(" · ") || t("ops.staff.bulk.noGroupOrPlace")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/** Every row with its result, as a CSV file (guide: "Download results CSV"). */
function downloadResults(result: BulkResult, t: ReturnType<typeof useT>) {
  const rows = ((result.details ?? []) as Detail[]).map((d) => [
    d.row,
    d.name,
    d.phone,
    d.status === "created" ? t("ops.staff.bulk.statusCreated") : d.status === "valid" ? t("ops.staff.bulk.statusReady") : t("ops.staff.bulk.statusFailed"),
    d.farmerGroup?.name ?? "",
    (d.messages?.length ? d.messages : d.ok || d.status !== "failed" ? [] : [d.message]).join(" · "),
  ]);
  downloadCsv(`farmers-upload-results-${nairobiToday()}`, [t("ops.staff.bulk.row"), t("ops.common.name"), t("ops.common.phone"), t("ops.common.status"), t("ops.common.group"), t("ops.staff.bulk.problem")], rows);
}

export function BulkUploadDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<BulkResult | null | "unsupported">(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const downloadTemplate = () => {
    const blob = new Blob([`${TEMPLATE_HEADER}\n${TEMPLATE_EXAMPLE}\n`], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "farmers-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const runPreview = async () => {
    if (!file) return setError(t("ops.staff.bulk.chooseFile"));
    setBusy(true);
    setError(null);
    try {
      const r = await staffApi.bulkFarmers(file, true);
      setPreview(r === null ? "unsupported" : r);
    } catch (e) {
      setError(errorText(e, "ops.staff.bulk.failed"));
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const r = await staffApi.bulkFarmers(file, false);
      setResult(r);
      if ((r?.created ?? 0) > 0) {
        showSuccess(t("ops.staff.bulk.created", { count: r?.created ?? 0 }));
        onCreated();
      }
    } catch (e) {
      setError(errorText(e, "ops.staff.bulk.failed"));
    } finally {
      setBusy(false);
    }
  };

  const valid = preview && preview !== "unsupported" ? preview.valid ?? preview.created ?? 0 : 0;
  const footer = result ? (
    <>
      {(result.details?.length ?? 0) > 0 && (
        <Button variant="outline" className="w-full sm:w-auto" onClick={() => downloadResults(result, t)}>
          <IconDownload aria-hidden="true" />
          {t("ops.staff.bulk.downloadResults")}
        </Button>
      )}
      <Button className="w-full sm:w-auto" onClick={onClose}>
        {t("common.actions.done")}
      </Button>
    </>
  ) : preview ? (
    <>
      <Button
        variant="outline"
        className="w-full sm:w-auto"
        onClick={() => {
          setPreview(null);
          setFile(null);
        }}
      >
        {t("ops.staff.bulk.chooseAnother")}
      </Button>
      <Button className="w-full sm:w-auto" disabled={busy || (preview !== "unsupported" && valid === 0)} onClick={create}>
        {preview === "unsupported" ? t("ops.staff.bulk.createAnyway") : t("ops.staff.bulk.createN", { count: valid })}
      </Button>
    </>
  ) : (
    <>
      <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
        {t("common.actions.cancel")}
      </Button>
      <Button className="w-full sm:w-auto" disabled={busy || !file} onClick={runPreview}>
        {busy ? t("common.states.loading") : t("ops.staff.bulk.check")}
      </Button>
    </>
  );

  return (
    <OpsDialog open wide onOpenChange={(o) => !o && onClose()} title={t("ops.staff.bulk.title")} footer={footer}>
      {result ? (
        <>
          <p className="text-lg font-bold">{t("ops.staff.bulk.resultSummary", { created: result.created ?? 0, failed: result.failed })}</p>
          <p className="text-base">{t("ops.staff.bulk.smsNote")}</p>
          <RowErrors result={result} />
          <ReadyRows result={result} created />
        </>
      ) : preview === "unsupported" ? (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">{t("ops.staff.bulk.noPreview")}</p>
      ) : preview ? (
        <>
          <p className="text-lg font-bold">{t("ops.staff.bulk.previewSummary", { count: valid, failed: preview.failed })}</p>
          <p className="text-base text-muted-foreground">{t("ops.staff.bulk.nothingCreated")}</p>
          <RowErrors result={preview} />
          <ReadyRows result={preview} created={false} />
        </>
      ) : (
        <>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-base">
            <li>{t("ops.staff.bulk.step1")}</li>
            <li>{t("ops.staff.bulk.step2")}</li>
            <li>{t("ops.staff.bulk.step3")}</li>
          </ol>
          <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={downloadTemplate}>
            <IconDownload aria-hidden="true" />
            {t("ops.staff.bulk.template")}
          </Button>
          <Field>
            <FieldLabel>{t("ops.staff.bulk.file")}</FieldLabel>
            <Input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <FieldDescription>{t("ops.staff.bulk.columns")}</FieldDescription>
          </Field>
        </>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}
