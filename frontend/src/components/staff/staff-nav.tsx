"use client";

import { CaretDown, CaretRight, List, Lock, Moon, SidebarSimple, Sun } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip } from "radix-ui";
import { useState } from "react";
import { ICONS, type NavItem } from "@/components/nav-links";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type NavGroup = { label: string; items: NavItem[] };

const pathOf = (href: string) => href.split(/[?#]/)[0] ?? href;

/** Flatten a nav tree for breadcrumbs and lookups. */
export function flattenNav(items: NavItem[]): NavItem[] {
  return items.flatMap((item) => [item, ...flattenNav(item.children ?? [])]);
}

/** "/staff", "/admin" and "/placement" are roots: active only on their own page. */
export function isNavActive(pathname: string, href: string) {
  const path = pathOf(href);
  if (path === "/staff" || path === "/admin" || path === "/placement") return pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Exact match preferred for nested trees so a child does not light up every ancestor the same way. */
function isNavExact(pathname: string, href: string) {
  return pathname === pathOf(href);
}

/** True when this item or any nested leaf matches — so parents stay marked when a child URL is not a path prefix. */
export function isNavBranch(pathname: string, item: NavItem): boolean {
  if (isNavActive(pathname, item.href)) return true;
  return (item.children ?? []).some((child) => isNavBranch(pathname, child));
}

/** Deepest nav trail for the current path (parent → … → leaf), for breadcrumbs. */
export function navTrail(items: NavItem[], pathname: string): NavItem[] | null {
  for (const item of items) {
    const childTrail = item.children?.length ? navTrail(item.children, pathname) : null;
    if (childTrail) return [item, ...childTrail];
    if (isNavActive(pathname, item.href)) return [item];
  }
  return null;
}

// Every row reserves the border the current one shows, so nothing shifts. Rows are taller under a finger.
const ROW = "flex items-center rounded-control border text-[13.5px] transition-colors max-lg:h-11";
const CURRENT = "border-neon/40 bg-neon/10 font-medium text-ink";
const RESTING = "border-transparent text-ink-muted hover:bg-hover hover:text-ink";

function NavLink({ item, collapsed, nested = false }: { item: NavItem; collapsed: boolean; nested?: boolean }) {
  const pathname = usePathname();
  const exact = isNavExact(pathname, item.href);
  const inBranch = isNavBranch(pathname, item);
  const Icon = ICONS[item.icon];
  const children = collapsed ? [] : (item.children ?? []);
  // Pages underneath show while you are among them; the caret overrides that either way.
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? inBranch;

  const shape = cn(
    ROW,
    collapsed ? "mx-auto size-10 justify-center" : nested ? "h-8 gap-3 px-3 text-[13px]" : "h-9 gap-3 px-3",
    children.length > 0 && "pr-10",
  );
  const content = (
    <>
      {!nested && <Icon aria-hidden weight={exact ? "fill" : "regular"} className={cn("size-[17px] shrink-0", exact && "text-neon-text")} />}
      {!collapsed && <span className="truncate">{item.label}</span>}
    </>
  );
  const link = item.locked ? (
    <span aria-disabled="true" title={item.locked} className={cn(shape, "cursor-not-allowed border-transparent text-ink-subtle")}>
      {content}
      {!collapsed && <Lock aria-hidden className="ml-auto size-3 shrink-0" />}
      {!collapsed && <span className="sr-only">{item.locked}</span>}
    </span>
  ) : (
    <Link
      href={item.href}
      aria-current={exact ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(shape, exact ? CURRENT : cn(RESTING, inBranch && !nested && "font-medium text-ink"))}
    >
      {content}
    </Link>
  );

  return (
    <li>
      {collapsed ? (
        <Tooltip.Root>
          <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
          <Tooltip.Portal>
            {/* Past the rail's own edge, so the card never straddles the border. */}
            <Tooltip.Content side="right" sideOffset={22} collisionPadding={8} className="z-50 animate-fade rounded-chip border border-line-strong bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink shadow-[var(--shadow-overlay)]">
              {item.locked ? `${item.label}: ${item.locked}` : item.label}
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      ) : (
        <div className="relative">
          <div className="grid">{link}</div>
          {children.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${open ? "Hide" : "Show"} pages under ${item.label}`}
              onClick={() => setChosen(!open)}
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-chip text-ink-subtle transition-colors hover:bg-hover hover:text-ink max-lg:size-9"
            >
              <CaretDown aria-hidden className={cn("size-3.5 transition-transform", open ? "text-neon-text" : "-rotate-90")} />
            </button>
          )}
        </div>
      )}
      {open && children.length > 0 && (
        <ul className="ml-[21px] mt-0.5 space-y-0.5 border-l border-neon/40 pl-2.5">
          {children.map((child) => (
            <NavLink key={`${child.href}:${child.label}`} item={child} collapsed={false} nested />
          ))}
        </ul>
      )}
    </li>
  );
}

export function StaffNav({ groups, collapsed = false }: { groups: NavGroup[]; collapsed?: boolean }) {
  const list = (group: NavGroup) => (
    <ul className="space-y-0.5">
      {group.items.map((item) => (
        <NavLink key={`${item.href}:${item.label}`} item={item} collapsed={collapsed} />
      ))}
    </ul>
  );
  return (
    <Tooltip.Provider delayDuration={150} skipDelayDuration={0}>
      <div className={collapsed ? "space-y-3" : "space-y-4"}>
        {groups.map((group, index) =>
          collapsed ? (
            <div key={group.label}>
              {index > 0 && <div aria-hidden className="mx-3 mb-3 h-px bg-line" />}
              {list(group)}
            </div>
          ) : (
            // A long console folds away by section.
            <details key={group.label} open className="group/section">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-chip px-3 py-1.5 text-[11.5px] font-medium text-ink-subtle transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className="h-px w-2.5 shrink-0 bg-neon" />
                  <span className="truncate">{group.label}</span>
                </span>
                <CaretDown aria-hidden className="size-3 shrink-0 opacity-0 transition group-hover/section:opacity-100 group-[:not([open])]/section:-rotate-90 group-[:not([open])]/section:opacity-100" />
              </summary>
              <div className="mt-0.5">{list(group)}</div>
            </details>
          ),
        )}
      </div>
    </Tooltip.Provider>
  );
}

function crumbLabel(step: string, labels: Map<string, string>, href: string) {
  return labels.get(href) ?? (step.length > 16 ? `${step.slice(0, 8)}…` : step);
}

/** Where you are as a path, each step a link back up. Prefers the sidebar tree when nested. */
export function StaffPath({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const labels = new Map(groups.flatMap((group) => flattenNav(group.items).map((item) => [pathOf(item.href), item.label])));
  const trail = navTrail(
    groups.flatMap((group) => group.items),
    pathname,
  );

  type Crumb = { href: string; label: string };
  let crumbs: Crumb[] = [];
  if (trail && trail.length > 0) {
    crumbs = trail.map((item) => ({ href: pathOf(item.href), label: item.label }));
    const leaf = crumbs[crumbs.length - 1]!.href;
    if (pathname.startsWith(`${leaf}/`)) {
      const extra = pathname.slice(leaf.length + 1).split("/").filter(Boolean);
      extra.forEach((step, index) => {
        const href = `${leaf}/${extra.slice(0, index + 1).join("/")}`;
        crumbs.push({ href, label: crumbLabel(step, labels, href) });
      });
    }
  } else {
    const steps = pathname.split("/").filter(Boolean);
    crumbs = steps.map((step, index) => {
      const href = `/${steps.slice(0, index + 1).join("/")}`;
      return { href, label: crumbLabel(step, labels, href) };
    });
  }

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 truncate text-[13.5px]">
      {crumbs.map((crumb, index) => {
        const last = index === crumbs.length - 1;
        return (
          <span key={`${crumb.href}:${crumb.label}`}>
            {index > 0 && <CaretRight aria-hidden className="mx-1.5 inline size-3 text-ink-subtle" />}
            {last ? (
              <span aria-current="page" className="font-medium text-ink">
                {crumb.label}
              </span>
            ) : (
              <Link href={crumb.href} className="text-ink-muted transition-colors hover:text-ink">
                {crumb.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** Below lg the sidebar folds into a floating panel behind a menu button. */
export function StaffMenu({ groups, college, title }: { groups: NavGroup[]; college?: React.ReactNode; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label="Open menu" className="-ml-1.5 grid size-9 place-items-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink lg:hidden">
        <List className="size-[18px]" />
      </DialogTrigger>
      <DialogContent title={title ?? "Menu"} className="!fixed !inset-auto !left-3 !top-3 !w-[min(calc(100vw-24px),320px)] !max-h-[calc(100dvh-24px)] !translate-x-0 !translate-y-0 !rounded-panel border border-line">
        {college && <div className="border-b border-line px-3 pb-3">{college}</div>}
        <nav aria-label="Main" className="overflow-y-auto px-3 py-3" onClick={(event) => (event.target as Element).closest("a") && setOpen(false)}>
          <StaffNav groups={groups} />
        </nav>
      </DialogContent>
    </Dialog>
  );
}

/** Dark and light, one click from anywhere in the console. */
export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={(event) => setTheme(next, event.nativeEvent)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="grid size-9 place-items-center rounded-control text-ink-muted transition-[color,background-color,transform] hover:bg-hover hover:text-ink active:scale-[0.97]"
    >
      {theme === "dark" ? <Sun className="size-[17px]" /> : <Moon className="size-[17px]" />}
    </button>
  );
}

export function SidebarCollapse({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
      title={`${collapsed ? "Expand" : "Collapse"} sidebar (Ctrl+B)`}
      className="grid size-8 place-items-center rounded-control text-ink-subtle transition-colors hover:bg-hover hover:text-ink"
    >
      <SidebarSimple className="size-[17px]" />
    </button>
  );
}
