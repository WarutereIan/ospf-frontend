import { cn } from "@/lib/utils";
import { useLanguage, useT, type Language } from "@/i18n";

interface LanguageSwitchProps {
  /** `full`: "EN | Kiswahili" (default). `compact`: "EN | SW" for the phone top bar. */
  variant?: "full" | "compact";
  className?: string;
}

/**
 * Two-button language switch, 48 px targets. The choice is saved on the device
 * and to the signed-in user's account (UX_API_CONTRACT §1).
 */
export function LanguageSwitch({ variant = "full", className }: LanguageSwitchProps) {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const options: { value: Language; short: string; long: string }[] = [
    { value: "en", short: t("common.language.shortEn"), long: t("common.language.english") },
    { value: "sw", short: t("common.language.shortSw"), long: t("common.language.kiswahili") },
  ];
  return (
    <div
      role="group"
      aria-label={t("common.language.label")}
      className={cn("inline-flex shrink-0 overflow-hidden rounded-lg border border-input/60 bg-card", className)}
    >
      {options.map((opt) => {
        const active = language === opt.value;
        const text = variant === "compact" ? opt.short : opt.value === "en" ? opt.short : opt.long;
        return (
          <button
            key={opt.value}
            type="button"
            lang={opt.value}
            aria-pressed={active}
            // The name starts with the visible text ("EN – English"), WCAG 2.5.3 label in name.
            aria-label={text === opt.long ? undefined : `${opt.short} – ${opt.long}`}
            onClick={() => {
              if (!active) setLanguage(opt.value);
            }}
            className={cn(
              "min-h-12 min-w-12 px-3 text-base font-semibold transition-colors focus-visible:-outline-offset-4 focus-visible:outline-foreground",
              active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
            )}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}
