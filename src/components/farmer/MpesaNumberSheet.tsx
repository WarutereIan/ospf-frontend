import { useState } from "react";
import { Link } from "react-router-dom";
import { IconLoader2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { showError, showSuccess } from "@/lib/toast";
import { saveMpesaNumber } from "@/services/farmerService";
import { actionError, normalizeKenyanPhone, markFarmerActionDone } from "./farmer-utils";
import "@/i18n/ns/farmer";

/** "Add your M-Pesa number": PATCH /users/me { mpesaNumber }. */
export function MpesaNumberSheet({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const t = useT();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeKenyanPhone(value);
    if (!normalized) {
      setError(t("farmer.mpesa.invalid"));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await saveMpesaNumber(normalized);
      showSuccess(t("farmer.mpesa.saved"));
      markFarmerActionDone();
      onOpenChange(false);
      setValue("");
      onSaved();
    } catch (err) {
      showError(actionError(t, err, "farmer.common.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)} title={t("farmer.mpesa.title")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.mpesa.intro")}</p>
        <Field>
          <FieldLabel>{t("farmer.mpesa.label")}</FieldLabel>
          <Input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
          <FieldDescription>{t("farmer.mpesa.hint")}</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.mpesa.save")}
        </Button>
        <Link to={PATHS.profile} className="inline-flex min-h-12 items-center justify-center text-base text-primary underline underline-offset-4">
          {t("farmer.mpesa.profileLink")}
        </Link>
      </form>
    </Sheet>
  );
}
