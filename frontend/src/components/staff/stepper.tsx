import { Check, Lock } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type Step = {
  id: string;
  label: string;
  /** One short line under the label, e.g. "3 of 4 tests pass". */
  note?: string;
  state: "done" | "current" | "todo" | "locked";
  /** Where the step lives, when each step is its own address; the step is then a link. */
  href?: string;
};

/**
 * The stages of a flow, in order. Done steps are buttons when `onSelect` is
 * given, so an author can go back; the rest only show where they are.
 */
export function Stepper({ steps, onSelect, label = "Progress" }: { steps: Step[]; onSelect?: (id: string) => void; label?: string }) {
  return (
    <ol aria-label={label} className="flex gap-px overflow-hidden rounded-panel border border-line bg-line">
      {steps.map((step, index) => {
        const body = (
          <>
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-pill font-mono text-[11px] tabular-nums transition-colors",
                step.state === "done" && "bg-success text-canvas",
                step.state === "current" && "bg-neon-text text-canvas",
                (step.state === "todo" || step.state === "locked") && "border border-line-strong text-ink-subtle",
              )}
            >
              {step.state === "done" ? <Check className="size-3.5" /> : step.state === "locked" ? <Lock className="size-3" /> : index + 1}
            </span>
            {/* A phone has room for one name: the others stay as numbers, still read out. */}
            <span className={cn("min-w-0", step.state !== "current" && "max-sm:sr-only")}>
              <span className={cn("block truncate text-[13.5px] font-medium", step.state === "current" ? "text-ink" : step.state === "done" ? "text-ink" : "text-ink-muted")}>{step.label}</span>
              {step.note && <span className="hidden truncate text-[12px] text-ink-muted sm:block">{step.note}</span>}
            </span>
          </>
        );
        const className = cn("flex items-center gap-3 bg-surface px-6 py-3.5 text-left max-sm:gap-2 max-sm:px-3", step.state === "current" && "shadow-[inset_0_-2px_0_var(--color-neon-text)] [background-image:linear-gradient(color-mix(in_srgb,var(--color-neon)_10%,transparent),color-mix(in_srgb,var(--color-neon)_10%,transparent))]");
        return (
          <li key={step.id} aria-current={step.state === "current" ? "step" : undefined} className={cn("min-w-0 sm:flex-1 sm:basis-0", step.state === "current" && "max-sm:flex-1")}>
            {step.href && step.state !== "current" && step.state !== "locked" ? (
              <Link href={step.href} className={cn(className, "h-full transition-colors hover:bg-hover")}>
                {body}
              </Link>
            ) : step.state === "done" && onSelect ? (
              <button type="button" onClick={() => onSelect(step.id)} className={cn(className, "w-full transition-colors hover:bg-hover")}>
                {body}
              </button>
            ) : (
              <div className={cn(className, "h-full")}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
