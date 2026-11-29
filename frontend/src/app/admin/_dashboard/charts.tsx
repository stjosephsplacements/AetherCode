import { panel } from "@/app/admin/_dashboard/panel";
import { cn } from "@/lib/utils";

/** One headline figure, as the staff pages show them. */
export function FigureCard({ label, value, note, tone, className }: { label: string; value: string; note: string; tone?: "good" | "warn" | "bad"; className?: string }) {
  return (
    <div className={cn(panel, className)}>
      <p className="text-[12.5px] text-ink-muted">{label}</p>
      <p className="mt-3 flex items-center gap-2 font-mono text-[2rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
        {tone && <span aria-hidden className={cn("size-2 rounded-pill", tone === "good" ? "bg-success" : tone === "warn" ? "bg-warning" : "bg-danger")} />}
        {value}
      </p>
      <p className="mt-2 text-[12.5px] text-ink-muted">{note}</p>
    </div>
  );
}
