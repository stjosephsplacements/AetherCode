"use client";

import { X } from "@phosphor-icons/react/ssr";
import { Dialog as Primitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

/** Full-viewport liquid-glass frost behind every modal and sheet. */
function Overlay() {
  return <Primitive.Overlay className="dialog-scrim fixed inset-0 z-50 animate-fade" />;
}

// A modal's action row: equal buttons spanning it, one filling it alone, and no icons in them.
const footer = [
  "grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3 border-t border-line bg-hover/40 px-6 py-4",
  // Important where the shared Button's own utilities (its pill radius) cannot be merged away.
  "[&_[data-variant]]:h-10 [&_[data-variant]]:w-full [&_[data-variant]]:!rounded-[8px] [&_[data-variant]]:text-[13.5px]",
  "[&_[data-variant]_svg:not(.animate-spin)]:hidden",
  "[&_[data-variant=primary]:not([data-tone=danger])]:bg-ink [&_[data-variant=primary]:not([data-tone=danger])]:text-canvas [&_[data-variant=primary]:not([data-tone=danger]):hover]:opacity-85",
].join(" ");

/** The action row for a form padded by 24px that ends the modal: it runs edge to edge. */
export const dialogFooter = `-mx-6 -mb-6 !mt-6 ${footer}`;

/** The action row placed directly in the modal, outside any padding. */
export function DialogFooter({ className, ...props }: ComponentProps<"footer">) {
  return <footer className={cn(footer, className)} {...props} />;
}

export function DialogCancel({ children = "Cancel" }: { children?: ReactNode }) {
  return (
    <Primitive.Close asChild>
      <Button type="button" variant="secondary">
        {children}
      </Button>
    </Primitive.Close>
  );
}

/** Spread onto an ActionForm inside a modal, for Cancel beside its submit button. */
export const modalForm = { cancel: <DialogCancel />, footerClassName: dialogFooter };

// Fields take the modal's own size and focus ring, whatever form is placed inside. Redesigned page forms share it.
export const fieldStyles = [
  "[&_input:not([type=number]):not([type=checkbox]):not([type=radio]):not([type=file])]:h-9",
  "[&_input:not([type=checkbox]):not([type=radio])]:rounded-[8px] [&_input:not([type=checkbox]):not([type=radio])]:bg-canvas [&_input:not([type=checkbox]):not([type=radio])]:shadow-none",
  "[&_textarea]:rounded-[8px] [&_textarea]:bg-canvas [&_textarea]:shadow-none",
  "[&_button[role=combobox]]:h-9 [&_button[role=combobox]]:rounded-[8px] [&_button[role=combobox]]:bg-canvas",
  "[&_input:focus]:border-ink-subtle [&_input:focus]:ring-2 [&_input:focus]:ring-ink/15",
  "[&_textarea:focus]:border-ink-subtle [&_textarea:focus]:ring-2 [&_textarea:focus]:ring-ink/15",
].join(" ");

/** A centred modal: a plain title with one line of context. Radix handles Esc, focus trapping and returning focus. */
export function DialogContent({
  title,
  description,
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Content> & { title: string; description?: ReactNode }) {
  return (
    <Primitive.Portal>
      <Overlay />
      <Primitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 flex max-h-[min(88dvh,820px)] w-[min(calc(100vw-32px),480px)] -translate-x-1/2 -translate-y-1/2 animate-pop flex-col overflow-hidden outline-none",
          "rounded-[12px] border border-line-strong bg-surface shadow-[var(--shadow-overlay)]",
          fieldStyles,
          className,
        )}
        {...props}
      >
        <header className="flex items-start justify-between gap-4 px-6 pb-1 pt-5">
          <div className="min-w-0">
            <Primitive.Title className="text-[16px] font-semibold leading-6 tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{title}</Primitive.Title>
            {description ? (
              <Primitive.Description className="mt-1 text-[13px] leading-5 text-ink-muted">{description}</Primitive.Description>
            ) : (
              <Primitive.Description className="sr-only">{title}</Primitive.Description>
            )}
          </div>
          <Primitive.Close aria-label="Close" className="-mr-2 -mt-1 grid size-8 shrink-0 place-items-center rounded-[8px] text-ink-subtle transition-colors hover:bg-hover hover:text-ink">
            <X className="size-4" />
          </Primitive.Close>
        </header>
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}

/** A panel that slides in from the right, for details beside a list. */
export function SheetContent({
  title,
  description,
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Content> & { title: string; description?: ReactNode }) {
  return (
    <Primitive.Portal>
      <Overlay />
      <Primitive.Content
        className={cn(
          "fixed inset-y-[var(--shell-gap)] right-[var(--shell-gap)] z-50 flex h-[calc(100dvh-2*var(--shell-gap))] w-[min(100vw,560px)] flex-col overflow-hidden rounded-panel border border-line-strong bg-surface shadow-[var(--shadow-overlay)] outline-none",
          "data-[state=open]:animate-[sheet-in_240ms_cubic-bezier(0.16,1,0.3,1)]",
          className,
        )}
        {...props}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <Primitive.Title className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</Primitive.Title>
            {description ? (
              <Primitive.Description className="mt-1 text-[13px] leading-relaxed text-ink-muted">{description}</Primitive.Description>
            ) : (
              <Primitive.Description className="sr-only">{title}</Primitive.Description>
            )}
          </div>
          <Primitive.Close
            aria-label="Close"
            className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="size-4" />
          </Primitive.Close>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
