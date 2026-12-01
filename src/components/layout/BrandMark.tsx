import { cn } from "@/lib/utils";

/** The sweet-potato logo mark (decorative brand orange). */
export function BrandMark({ className }: { className?: string }) {
  return <img src="/sweet-potato_1.svg" alt="" width={32} height={32} className={cn("size-8 shrink-0", className)} />;
}
