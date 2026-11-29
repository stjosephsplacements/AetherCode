import { ArrowsOut } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import { Dialog, DialogCancel, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type Expand = { title: string; description?: string; content: ReactNode };

/** The whole of what a card or figure summarises, in a modal. */
export function ExpandDialog({ expand, label, className, children }: { expand: Expand; label: string; className: string; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger aria-label={label} className={className}>
        {children}
      </DialogTrigger>
      <DialogContent title={expand.title} description={expand.description} className="w-[min(calc(100vw-32px),880px)]">
        <div className="min-h-0 overflow-y-auto p-6 pt-4">{expand.content}</div>
        <DialogFooter>
          <DialogCancel>Close</DialogCancel>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const DOT = { good: "bg-success", warn: "bg-warning", bad: "bg-danger" };

/** One cell of the figure strip: a number, what it counts and a line of context. It opens its detail when it has one. */
export function Figure({ label, value, note, tone, expand }: { label: string; value: string; note: string; tone?: keyof typeof DOT; expand?: Expand }) {
  const body = (
    <>
      <span className="block text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{value}</span>
      <span className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-ink-muted">
        {tone && <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])} />}
        {label}
      </span>
      <span className="mt-0.5 block truncate text-[12px] text-ink-subtle">{note}</span>
    </>
  );
  return (
    <li className="flex min-w-0 flex-1 basis-40 bg-surface">
      {expand ? (
        <ExpandDialog expand={expand} label={`${label}: ${value}, ${note}. Show detail`} className="group relative block w-full px-6 py-4 text-left transition-colors hover:bg-hover">
          {body}
          <ArrowsOut aria-hidden className="absolute right-4 top-4 size-3.5 text-ink-subtle transition-colors group-hover:text-ink" />
        </ExpandDialog>
      ) : (
        <div className="w-full px-6 py-4">{body}</div>
      )}
    </li>
  );
}
