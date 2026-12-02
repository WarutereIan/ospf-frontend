/**
 * First accept: "Is 0712 345 678 your M-Pesa number?" (audit round 3, P1).
 * Before, a farmer could accept without a payout number and the buyer was told
 * "Call John to agree how to pay". The first time a farmer accepts on this
 * phone we confirm the number (or take another) and only then accept.
 */
import { useEffect, useRef, useState } from "react";
import { IconDeviceMobile, IconLoader2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useT } from "@/i18n";
import { focusFirstError } from "@/lib/focus-first-error";
import { getMyAccount, saveMpesaNumber } from "@/services/farmerService";
import { actionError, normalizeKenyanPhone } from "./farmer-utils";
import { mpesaConfirmedKey, showPhone } from "./mpesa";
import "@/i18n/ns/farmer";

export function MpesaConfirmSheet({ open, onClose, onConfirmed }: { open: boolean; onClose: () => void; onConfirmed: () => void }) {
  const t = useT();
  const { user } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setError(null);
    setValue("");
    setCurrent(undefined);
    getMyAccount().then(
      (a) => {
        if (!alive) return;
        const n = a.profile?.mpesaNumber ?? a.mpesaNumber ?? null;
        setCurrent(n);
        setEditing(!n);
        if (!n && a.phone) setValue(showPhone(a.phone));
      },
      () => alive && (setCurrent(null), setEditing(true)),
    );
    return () => {
      alive = false;
    };
  }, [open]);

  const done = () => {
    try {
      if (user?.id) localStorage.setItem(mpesaConfirmedKey(user.id), "1");
    } catch {
      /* private mode: we just ask again next time */
    }
    onConfirmed();
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeKenyanPhone(value);
    if (!normalized) {
      setError(t("farmer.mpesa.invalid"));
      focusFirstError(formRef.current);
      return;
    }
    setBusy(true);
    try {
      await saveMpesaNumber(normalized);
      done();
    } catch (err) {
      setError(actionError(t, err, "farmer.common.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.a3.mpesa.title")}>
      {current === undefined ? (
        <div className="flex items-center gap-2 p-4 text-base text-muted-foreground" aria-busy="true">
          <IconLoader2 aria-hidden="true" className="size-5 animate-spin" />
          {t("common.states.loading")}
        </div>
      ) : !editing && current ? (
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-start gap-3">
            <IconDeviceMobile aria-hidden="true" className="mt-1 size-6 shrink-0 text-primary" />
            <div>
              <p className="text-lg font-bold">{t("farmer.a3.mpesa.question", { phone: showPhone(current) })}</p>
              <p className="text-base text-muted-foreground">{t("farmer.a3.mpesa.why")}</p>
            </div>
          </div>
          <Button size="lg" variant="success" className="w-full" onClick={done}>
            {t("farmer.a3.mpesa.yes")}
          </Button>
          <Button size="lg" variant="outline" className="w-full" onClick={() => setEditing(true)}>
            {t("farmer.a3.mpesa.another")}
          </Button>
        </div>
      ) : (
        <form ref={formRef} onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
          <p className="text-base">{current ? t("farmer.a3.mpesa.whyChange") : t("farmer.a3.mpesa.whyMissing")}</p>
          <Field>
            <FieldLabel>{t("farmer.mpesa.label")}</FieldLabel>
            <Input type="tel" inputMode="tel" autoComplete="tel" value={value} onChange={(e) => setValue(e.target.value)} />
            <FieldDescription>{t("farmer.mpesa.hint")}</FieldDescription>
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
            {t("farmer.a3.mpesa.saveAccept")}
          </Button>
        </form>
      )}
    </Sheet>
  );
}
