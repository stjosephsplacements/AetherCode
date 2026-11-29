import Link from "next/link";
import { cn } from "@/lib/utils";

export function AnalyticsTabs({ tab }: { tab: "overview" | "profiles" }) {
  return (
    <nav aria-label="Analytics views" className="flex gap-1 rounded-[10px] border border-line bg-surface p-1 text-[13px]">
      {(
        [
          { id: "overview", href: "/staff/analytics", label: "Overview" },
          { id: "profiles", href: "/staff/analytics?tab=profiles", label: "Profiles" },
        ] as const
      ).map((entry) => (
        <Link
          key={entry.id}
          href={entry.href}
          aria-current={tab === entry.id ? "page" : undefined}
          className={cn(
            "rounded-[7px] px-3.5 py-1.5 font-medium transition-colors",
            tab === entry.id ? "bg-neon/10 text-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-neon)_40%,transparent)]" : "text-ink-muted hover:bg-hover hover:text-ink",
          )}
        >
          {entry.label}
        </Link>
      ))}
    </nav>
  );
}
