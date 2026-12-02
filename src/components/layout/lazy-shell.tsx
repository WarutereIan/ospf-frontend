/* eslint-disable react-refresh/only-export-components -- lazy component plus its loader */
import { lazy, Suspense, type ReactNode } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getCurrentLanguage, loadLanguage } from "@/i18n/core";

/** Starts (or reuses) the download of the signed-in shell chunk. */
export const loadSignedInShell = () => import("./SignedInShell");

const LazyShell = lazy(async () => {
  const mod = await loadSignedInShell();
  await loadLanguage(getCurrentLanguage());
  return mod;
});

/** The signed-in app shell (providers + Layout), loaded on demand. */
export function SignedInShell({ children }: { children?: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background p-4">
          <PageSkeleton />
        </div>
      }
    >
      <LazyShell>{children}</LazyShell>
    </Suspense>
  );
}
