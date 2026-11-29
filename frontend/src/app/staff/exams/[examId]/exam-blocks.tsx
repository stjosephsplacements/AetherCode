import Link from "next/link";
import { card } from "@/app/admin/_dashboard/blocks";
import { Badge } from "@/components/ui/card";
import type { ExamVersion } from "@/lib/api-types";
import { cn } from "@/lib/utils";

/** The pieces every page of one exam is built from. No server or client code, so either side may use them. */

export const examWrap = "animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4";

type Tab = "setup" | "preview" | "monitor" | "results" | "similarity";

const TABS: { key: Tab; label: string; path: string; published?: boolean }[] = [
  { key: "setup", label: "Setup", path: "" },
  { key: "preview", label: "Preview", path: "/preview" },
  { key: "monitor", label: "Live monitor", path: "/monitor", published: true },
  { key: "results", label: "Results", path: "/results", published: true },
  { key: "similarity", label: "Similarity", path: "/similarity", published: true },
];

export const hasClosed = (iso: string) => Date.parse(iso) < Date.now();

/** Where the reader is: the way back, the page's name, and the other pages of this exam. */
export function ExamHeader({
  examId,
  version,
  tab,
  title,
  meta,
  back,
  actions,
  status = true,
}: {
  examId: string;
  version: ExamVersion;
  tab: Tab;
  title: string;
  meta: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
  /** False where the title is not the exam, so the exam's state would read as the title's. */
  status?: boolean;
}) {
  const draft = version.status === "draft";
  const way = back ?? (tab === "setup" ? { href: "/staff/exams", label: "Exams" } : { href: `/staff/exams/${examId}`, label: version.title });
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link href={way.href} className="text-[12.5px] font-medium text-ink-muted transition-colors hover:text-ink">
            {way.label}
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-[22px] font-semibold tracking-[-0.025em] text-ink [overflow-wrap:anywhere]">{title}</h1>
            {status && (
              <Badge tone={draft ? "warning" : hasClosed(version.closes_at) ? "neutral" : "success"}>{draft ? "Draft" : hasClosed(version.closes_at) ? "Closed" : "Published"}</Badge>
            )}
          </div>
          <p className="text-[13px] text-ink-muted">{meta}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <nav aria-label="Exam pages" className="flex max-w-full gap-1 self-start overflow-x-auto rounded-[10px] border border-line bg-surface p-1">
        {TABS.filter((entry) => !entry.published || !draft).map((entry) => (
          <Link
            key={entry.key}
            href={`/staff/exams/${examId}${entry.path}`}
            aria-current={entry.key === tab ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-[7px] px-3.5 py-1.5 text-[13px] font-medium transition-colors",
              entry.key === tab ? "bg-neon/10 text-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-neon)_40%,transparent)]" : "text-ink-muted hover:bg-hover hover:text-ink",
            )}
          >
            {entry.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

/** A card with a titled head. Its body brings its own padding, so a table can run edge to edge. */
export function Block({ title, note, actions, className, children }: { title: string; note?: React.ReactNode; actions?: React.ReactNode; className?: string; children?: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn(card, "overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-6 py-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{title}</h2>
          {note && <p className="mt-0.5 max-w-[72ch] text-[13px] text-ink-muted">{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** The numbers that answer "where does this stand", in one ruled strip. */
export function Figures({ items }: { items: { label: string; value: React.ReactNode; note?: string }[] }) {
  return (
    <dl className={cn(card, "flex flex-wrap gap-px overflow-hidden bg-line")}>
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-1 basis-40 flex-col bg-surface px-6 py-4">
          <dt className="text-[12.5px] text-ink-muted">{item.label}</dt>
          <dd className="mt-1 text-[2.1rem] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-neon-text">{item.value}</dd>
          {item.note && <dd className="text-[12px] text-ink-subtle">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Blank({ title, children, className }: { title: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1 px-6 py-12 text-center", className)}>
      <p className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">{title}</p>
      {children && <p className="max-w-[52ch] text-[13px] text-ink-muted">{children}</p>}
    </div>
  );
}
