import { IconAlertTriangle, IconRefresh, IconWifiOff } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { NetworkError } from "@/lib/api-client";

interface ErrorStateProps {
  /** Error message to show. With neither `message` nor `error`, nothing is rendered. */
  message?: string | null;
  /** The caught error: a network failure shows "No network…" instead of its raw message. */
  error?: unknown;
  /** Title above the message. Defaults to "Something went wrong" / "No network". */
  title?: string;
  /** Retry handler: renders a "Try again" button when provided. */
  onRetry?: () => void;
  /** `inline` (default): a banner inside a page. `page`: a centred block that replaces the page. */
  variant?: "inline" | "page";
  className?: string;
}

/** True for "could not reach the server" failures (fetch TypeError, NetworkError, offline). */
// eslint-disable-next-line react-refresh/only-export-components
export function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return looksLikeNetworkError(error);
}

function looksLikeNetworkError(error: unknown): boolean {
  if (error instanceof NetworkError) return true;
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return /failed to fetch|networkerror|network request failed|load failed|unable to reach the server|dynamically imported module|unable to preload css|importing a module script failed/i.test(message);
}

/**
 * Error with a recovery action. Used whenever a fetch failed, so a backend
 * failure is never shown as an empty list. Announced by screen readers (role=alert).
 */
export function ErrorState({ message, error, title, onRetry, variant = "inline", className }: ErrorStateProps) {
  const t = useT();
  if (!message && error === undefined) return null;
  const offline = isNetworkFailure(error ?? message);
  const heading = title ?? (offline ? t("common.errors.offlineTitle") : t("common.errors.boundaryTitle"));
  // A raw technical message ("Failed to fetch") becomes the plain network text.
  const body =
    message && !looksLikeNetworkError(message) ? message : offline ? t("common.errors.network") : t("common.errors.generic");
  const Icon = offline ? IconWifiOff : IconAlertTriangle;

  if (variant === "page") {
    return (
      <div role="alert" className={cn("mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-12 text-center", className)}>
        <span className="flex size-14 items-center justify-center rounded-full bg-destructive-tint">
          <Icon aria-hidden="true" className="size-7 text-destructive" />
        </span>
        <h2 className="text-xl font-bold">{heading}</h2>
        <p className="text-base text-muted-foreground">{body}</p>
        {onRetry && (
          <Button onClick={onRetry} className="mt-2 w-full sm:w-auto">
            <IconRefresh aria-hidden="true" />
            {t("common.actions.tryAgain")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive-tint p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-5 flex-shrink-0 text-destructive" />
        <div>
          <p className="text-base font-semibold text-destructive-ink">{heading}</p>
          <p className="text-sm text-foreground">{body}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} className="w-full sm:w-auto">
          <IconRefresh aria-hidden="true" />
          {t("common.actions.tryAgain")}
        </Button>
      )}
    </div>
  );
}
