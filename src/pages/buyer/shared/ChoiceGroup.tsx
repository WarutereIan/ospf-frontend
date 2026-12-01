import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Choice<V extends string> {
  value: V;
  label: string;
  hint?: ReactNode;
}

/**
 * Radio buttons as big tappable cards (≥56 px), native inputs so keyboard and
 * screen readers work as usual. `legend` names the group.
 */
export function ChoiceGroup<V extends string>({
  legend,
  value,
  onChange,
  choices,
  name,
  className,
  columns = 1,
}: {
  legend: string;
  value: V | null;
  onChange: (v: V) => void;
  choices: ReadonlyArray<Choice<V>>;
  name?: string;
  className?: string;
  columns?: 1 | 2;
}) {
  const autoName = useId();
  const groupName = name ?? autoName;
  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-2", className)}>
      <legend className="mb-2 text-base font-semibold text-foreground">{legend}</legend>
      <div className={cn("grid gap-2", columns === 2 && "sm:grid-cols-2")}>
        {choices.map((c) => {
          const checked = value === c.value;
          return (
            <label
              key={c.value}
              className={cn(
                "flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border p-3 text-base transition-colors",
                checked ? "border-primary bg-brand-orange-tint" : "border-input/60 bg-card hover:bg-accent",
              )}
            >
              <input
                type="radio"
                name={groupName}
                value={c.value}
                checked={checked}
                onChange={() => onChange(c.value)}
                className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold text-foreground">{c.label}</span>
                {c.hint && <span className="text-sm text-muted-foreground">{c.hint}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
