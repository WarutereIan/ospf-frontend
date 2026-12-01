import { useT, type TranslationKey } from "@/i18n";
import { useNavBadge } from "@/lib/nav-badges";
import { cn } from "@/lib/utils";

/**
 * Count pill on a navigation item (see src/lib/nav-badges.ts). The visible
 * number is decorative; screen readers get `labelKey` ({count} plural) instead.
 */
export function NavBadge({
  badgeKey,
  labelKey,
  className,
  srOnly = false,
}: {
  badgeKey?: string;
  labelKey?: TranslationKey;
  className?: string;
  /** Render only the screen-reader text (the pill is drawn elsewhere). */
  srOnly?: boolean;
}) {
  const t = useT();
  const count = useNavBadge(badgeKey);
  if (!badgeKey || count <= 0) return null;
  if (srOnly) return labelKey ? <span className="sr-only">, {t(labelKey, { count })}</span> : null;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex min-w-6 items-center justify-center rounded-full bg-destructive px-1.5 text-sm leading-6 font-bold text-destructive-foreground tabular-nums",
          className
        )}
      >
        {count > 99 ? "99+" : count}
      </span>
      {labelKey && <span className="sr-only">, {t(labelKey, { count })}</span>}
    </>
  );
}
