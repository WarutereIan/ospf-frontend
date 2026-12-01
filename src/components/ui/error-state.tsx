import { IconAlertTriangle, IconRefresh } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  /** Error message to show (nothing is rendered when empty). */
  message?: string | null;
  /** Optional title shown above the message. */
  title?: string;
  /** Retry handler: renders a "Try again" button when provided. */
  onRetry?: () => void;
  className?: string;
}

/**
 * Inline error banner with an optional retry button.
 * Used when a data fetch failed, so a backend failure is never shown as an
 * empty list.
 */
export function ErrorState({ message, title = "Couldn't load data", onRetry, className }: ErrorStateProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <IconAlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
        <div>
          <p className="text-sm font-medium text-destructive">{title}</p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="self-start sm:self-auto">
          <IconRefresh className="mr-2 h-4 w-4" />
          Try again
        </Button>
      )}
    </div>
  );
}
