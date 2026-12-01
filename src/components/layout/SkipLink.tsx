import { useT } from "@/i18n";

/** First focusable element: jumps to <main id="main-content">. */
export function SkipLink() {
  const t = useT();
  return (
    <a
      href="#main-content"
      onClick={(e) => {
        const main = document.getElementById("main-content");
        if (!main) return;
        e.preventDefault();
        main.focus();
        main.scrollIntoView();
      }}
      className="sr-only z-[200] rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      {t("common.shell.skipToContent")}
    </a>
  );
}
