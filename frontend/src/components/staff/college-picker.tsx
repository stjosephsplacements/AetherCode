"use client";

import { CaretUpDown, Check } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { collegeHref } from "@/lib/links";
import { cn } from "@/lib/utils";

const itemClass = "flex w-full cursor-default items-center gap-2.5 rounded-chip px-2 py-1.5 text-[13.5px] text-ink outline-none data-[highlighted]:bg-hover";

/** The admin sidebar's workspace switcher: picking a college opens its /staff workspace. */
export function CollegePicker({ colleges, selected }: { colleges: { id: string; name: string }[]; selected: string }) {
  const current = colleges.find((college) => college.id === selected);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="College workspace"
        className="flex w-full items-center gap-2.5 rounded-control border border-line bg-surface px-3 py-2 text-left shadow-[var(--shadow-hairline)] outline-none transition-colors hover:border-line-strong focus-visible:border-line-strong data-[state=open]:border-line-strong"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-ink">{current?.name ?? "Choose a college"}</span>
          <span className="block truncate text-[11.5px] text-ink-subtle">College workspace</span>
        </span>
        <CaretUpDown aria-hidden className="size-4 shrink-0 text-ink-subtle" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-[60] max-h-[min(22rem,var(--radix-dropdown-menu-content-available-height))] w-[max(var(--radix-dropdown-menu-trigger-width),15rem)] animate-fade overflow-y-auto rounded-control border border-line-strong bg-surface p-1 shadow-[var(--shadow-overlay)]"
        >
          {colleges.length === 0 && <p className="px-2 py-2 text-[13px] text-ink-muted">No colleges yet.</p>}
          {colleges.map((college) => (
            <DropdownMenu.Item
              key={college.id}
              // A plain navigation: the open route sets the college cookie and redirects.
              onSelect={() => college.id !== selected && window.location.assign(collegeHref("/staff", college.id))}
              className={itemClass}
            >
              <span className="min-w-0 flex-1 truncate">{college.name}</span>
              {college.id === selected && <Check aria-label="Open now" className="size-4 shrink-0 text-brand" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild>
            <Link href="/admin/colleges" className={cn(itemClass, "text-ink-muted")}>
              Manage colleges
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
