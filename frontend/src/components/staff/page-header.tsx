import { WarningCircle } from "@phosphor-icons/react/ssr";
import type { GatewayError } from "@/lib/server/gateway";
import { cn } from "@/lib/utils";

/** The page's name, one line of context and its actions. */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink [overflow-wrap:anywhere] [text-wrap:balance]">{title}</h1>
        {description && <p className="max-w-[90ch] text-[13px] text-ink-muted [text-wrap:pretty]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, description, children, actions }: { title: string; description?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {description && <p className="mt-0.5 max-w-[90ch] text-[13px] text-ink-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-panel border border-line bg-surface px-6 py-12 text-center">
      <div className="mx-auto max-w-[40ch] font-[family-name:var(--font-display-serif)] text-[1.6rem] leading-snug text-ink [text-wrap:balance]">{children}</div>
    </div>
  );
}

/** Shown when a request fails, typically because the role may not read this. */
export function LoadError({ error }: { error: unknown }) {
  const status = (error as GatewayError | undefined)?.status;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-panel border border-line bg-surface px-5 py-4 text-sm text-ink-muted">
      <WarningCircle className="mt-0.5 size-4 shrink-0 text-danger" />
      <p>
        {status === 403
          ? "Your role cannot see this. Ask a college administrator."
          : `This could not be loaded${error instanceof Error ? `: ${error.message}` : "."}`}
      </p>
    </div>
  );
}

/** A list for staff pages: quiet column heads, rows that light up on hover. Flush sits inside a card that frames it. */
export function Table({ head, flush = false, children }: { head: string[]; flush?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "overflow-x-auto",
        flush
          ? "border-t border-line [&_td:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:first-child]:pl-6 [&_th:last-child]:pr-6"
          : "rounded-panel border border-line bg-surface [&_td:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:first-child]:pl-6 [&_th:last-child]:pr-6",
      )}
    >
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {head.map((label, index) => (
              <th key={`${label}-${index}`} scope="col" className="px-4 py-2.5 text-[12.5px] font-normal text-ink-muted">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_tr]:transition-colors [&_tr:hover]:bg-hover [&_tr+tr]:border-t [&_tr+tr]:border-line">{children}</tbody>
      </table>
    </div>
  );
}
