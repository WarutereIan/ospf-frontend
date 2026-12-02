/* eslint-disable react-refresh/only-export-components -- shared ops kit: components plus their small hooks/helpers */
/**
 * Small building blocks shared by the operational screens (centre manager,
 * transporter, input provider, officer, staff). Phone first: 48 px targets,
 * one primary action, plain words from the `ops` namespace.
 */
import { isUngraded } from "@/lib/grade";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { IconMinus, IconPhone, IconPlus, IconX } from "@tabler/icons-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "@/lib/utils";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { useLanguage, useT } from "@/i18n";
import { ApiError } from "@/lib/api-client";
import { isNetworkFailure } from "@/components/ui/error-state";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { TranslationKey } from "@/i18n";
import { useVarietyName } from "@/lib/labels";
import "@/i18n/ns/ops";

// ------------------------------------------------------------------ data

export interface LoadState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => Promise<void>;
  setData: (updater: (prev: T | undefined) => T | undefined) => void;
}

/**
 * Loads data once per `deps` change (no loops: the loader is read from a ref).
 * `reload()` refetches without clearing what is on screen.
 */
export function useLoad<T>(loader: () => Promise<T>, deps: readonly unknown[], enabled = true): LoadState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(enabled);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const seq = useRef(0);

  const run = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const result = await loaderRef.current();
      if (id === seq.current) {
        setDataState(result);
        setError(null);
      }
    } catch (e) {
      if (id === seq.current) setError(e);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  const setData = useCallback((updater: (prev: T | undefined) => T | undefined) => setDataState((p) => updater(p)), []);
  return { data, error, loading, reload: run, setData };
}

/** True for backend messages that are safe to show as they are (no raw enums/ids). */
function readableMessage(message: string): boolean {
  if (!message || message.length > 200) return false;
  if (/[A-Z]{2,}_[A-Z_]+/.test(message)) return false; // RAW_ENUM
  if (/[0-9a-f]{8}-[0-9a-f]{4}-/i.test(message)) return false; // uuid
  return !/^(an error occurred|internal server error|bad request)$/i.test(message.trim());
}

/**
 * Turns a failed request into words for the screen: network problems and
 * permission errors get the shared wording; English screens may show a
 * readable backend message; otherwise the action's own fallback.
 */
export function useErrorText() {
  const t = useT();
  const { language } = useLanguage();
  return useCallback(
    (error: unknown, fallbackKey: TranslationKey): string => {
      if (isNetworkFailure(error)) return t("common.errors.network");
      if (error instanceof ApiError) {
        if (error.status === 403) return t("ops.common.notAllowed");
        if (error.status === 429) return t("ops.common.tooMany");
        if (language === "en" && error.status < 500 && readableMessage(error.message)) return error.message;
      }
      return t(fallbackKey);
    },
    [t, language],
  );
}

// ------------------------------------------------------------------ layout

/** A section of a work queue: heading with a count and an optional action. */
export function Section({
  title,
  count,
  action,
  children,
  className,
  id,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section aria-labelledby={id ? `${id}-h` : undefined} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id={id ? `${id}-h` : undefined} className="min-w-0 text-xl font-bold [overflow-wrap:break-word]">
          {title}
          {typeof count === "number" && <span className="ml-2 tabular-nums text-muted-foreground">({count})</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Card surface for list items (border only, no shadow). */
export function OpsCard({ children, className, as: As = "div" }: { children: ReactNode; className?: string; as?: "div" | "article" }) {
  return <As className={cn("flex flex-col gap-3 rounded-xl border border-border bg-card p-4", className)}>{children}</As>;
}

/** Label/value row inside a card. */
/** A labelled value; `big` for summary figures (home "This month" / "This week"), so numbers stand out from labels. */
export function Fact({ label, children, className, big }: { label: string; children: ReactNode; className?: string; big?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words font-semibold", big ? "text-2xl font-bold tabular-nums" : "text-base")}>{children}</dd>
    </div>
  );
}

export function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("grid grid-cols-2 gap-x-4 gap-y-3 [overflow-wrap:anywhere]", className)}>{children}</dl>;
}

/** "Call 0712 345 678" as a 48 px tel: link. Renders nothing without a phone. */
export function TelLink({
  phone,
  label,
  variant = "outline",
  className,
}: {
  phone: string | null | undefined;
  label?: string;
  variant?: "outline" | "link" | "inline";
  className?: string;
}) {
  const t = useT();
  if (!phone) return null;
  const shown = displayPhone(phone);
  const text = label ?? t("ops.common.callPhone", { phone: shown });
  if (variant === "inline") {
    return (
      <a href={`tel:${phone}`} className={cn("inline-flex min-h-12 items-center gap-2 text-base font-semibold text-primary underline-offset-4 hover:underline", className)}>
        <IconPhone aria-hidden="true" className="size-5" />
        {text}
      </a>
    );
  }
  return (
    <a
      href={`tel:${phone}`}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-4 text-base font-semibold text-foreground hover:bg-accent md:min-h-10",
        variant === "link" && "border-transparent bg-transparent px-0 text-primary",
        className,
      )}
    >
      <IconPhone aria-hidden="true" className="size-5" />
      {text}
    </a>
  );
}

/** +254712345678 → 0712 345 678 (how people in Kenya read numbers). */
export function displayPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  let local = digits;
  if (digits.startsWith("254") && digits.length === 12) local = `0${digits.slice(3)}`;
  if (/^0\d{9}$/.test(local)) return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  return phone;
}

/**
 * A focused task: bottom sheet on phones, centred dialog from `md`.
 * `footer` stays pinned at the bottom (the next action).
 */
export function OpsDialog({
  open,
  onOpenChange,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const isPhone = useIsPhone();
  const t = useT();
  if (isPhone) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={title}>
        <div className="flex flex-col gap-4 p-4">{children}</div>
        {footer && <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">{footer}</div>}
      </Sheet>
    );
  }
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Popup
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-card text-card-foreground shadow-xl outline-none",
            wide ? "max-w-2xl" : "max-w-lg",
          )}
        >
          <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-5">
            <DialogPrimitive.Title className="text-lg font-bold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label={t("common.actions.close")}
              className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-muted"
            >
              <IconX aria-hidden="true" className="size-6" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">{children}</div>
          {footer && <div className="flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:justify-end">{footer}</div>}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** − 12 + stepper for whole numbers (48 px buttons). */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 10_000_000,
  step = 1,
  label,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  disabled?: boolean;
}) {
  const t = useT();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)));
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t("ops.common.decrease", { label })}
        disabled={disabled || value <= min}
        onClick={() => onChange(clamp(value - step))}
      >
        <IconMinus aria-hidden="true" />
      </Button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        className="h-12 w-24 rounded-lg border border-input bg-card px-2 text-center text-xl font-bold tabular-nums md:h-10"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t("ops.common.increase", { label })}
        disabled={disabled || value >= max}
        onClick={() => onChange(clamp(value + step))}
      >
        <IconPlus aria-hidden="true" />
      </Button>
    </div>
  );
}

/** Inline error under a form or action (announced). */
export function InlineError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg bg-destructive-tint px-3 py-2 text-base font-semibold text-destructive-ink">
      {children}
    </p>
  );
}

/** Variety code (KENYA, SPK004…) → translated name (shared with farmer and buyer screens). */
export function useVarietyLabel() {
  const t = useT();
  const name = useVarietyName();
  return useCallback(
    (code: string | null | undefined) => {
      const c = String(code ?? "").trim();
      if (!c) return t("ops.common.varietyUnknown");
      return name(c);
    },
    [t, name],
  );
}

/** Grade letter → "Grade A". */
export function useGradeLabel() {
  const t = useT();
  return useCallback(
    (g: string | null | undefined) =>
      isUngraded(g) ? t("common.grade.ungraded") : g ? t("ops.common.grade", { grade: String(g).toUpperCase() }) : t("ops.common.gradeUnknown"),
    [t],
  );
}

/** Whole days since a date (0 for today). */
export function daysSince(date: string | null | undefined, now = Date.now()): number {
  if (!date) return 0;
  const d = new Date(date).getTime();
  if (Number.isNaN(d)) return 0;
  return Math.max(0, Math.floor((now - d) / 86_400_000));
}

/**
 * The detail screen's primary action: pinned above the bottom navigation on
 * phones (field roles), inline from `md`.
 */
export function StickyAction({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(4.25rem+1px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 border-t border-border bg-card p-3 md:static md:flex-row md:border-0 md:bg-transparent md:p-0">
      {children}
    </div>
  );
}

/**
 * After a failed submit: scroll to and focus the first field with an error
 * (inside the open dialog when there is one), so long forms never hide it.
 */
export function focusFirstInvalid() {
  const run = () => {
    const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
    const scope: ParentNode = dialogs.length ? dialogs[dialogs.length - 1] : document;
    // Earliest field in the form with an error (document order), then any group marked invalid.
    const el =
      scope.querySelector<HTMLElement>('[data-slot="field"][data-invalid] :is(input, textarea, select, button), [aria-invalid="true"]') ??
      scope.querySelector<HTMLElement>("[data-invalid-scope] :is(input, button)");
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
  };
  // Errors render on the next commit (FieldError marks its Field invalid in a layout effect).
  requestAnimationFrame(() => requestAnimationFrame(run));
}
