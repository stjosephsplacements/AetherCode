"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountMenu } from "@/components/account-menu";
import { type NavGroup, SidebarCollapse, StaffNav } from "@/components/staff/staff-nav";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import type { Viewer } from "@/lib/viewer";
import { cn } from "@/lib/utils";

function remember(collapsed: boolean) {
  // Remembering it is a functional cookie: only with consent, like the theme.
  try {
    if (JSON.parse(localStorage.getItem("aether-consent") ?? "{}").functional !== true) return;
  } catch {
    return;
  }
  document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Console sidebar, flat on the shell: labels when expanded, an icon rail when
 * collapsed. Ctrl/Cmd+B toggles width.
 */
export function StaffSidebar({
  viewer,
  groups,
  brand,
  college,
  initiallyCollapsed,
  home = "/staff",
  consoleLabel,
}: {
  home?: string;
  consoleLabel?: string;
  viewer: Viewer;
  groups: NavGroup[];
  brand: React.ReactNode;
  college?: React.ReactNode;
  initiallyCollapsed: boolean;
}) {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const toggle = () =>
    setCollapsed((current) => {
      remember(!current);
      return !current;
    });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key?.toLowerCase() !== "b" || !(event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, [contenteditable], .monaco-editor")) return;
      event.preventDefault();
      setCollapsed((current) => {
        remember(!current);
        return !current;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <aside
      data-collapsed={collapsed || undefined}
      className={cn(
        "z-30 hidden h-full shrink-0 flex-col overflow-hidden transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] lg:flex print:hidden",
        collapsed ? "w-[var(--sidebar-collapsed)]" : "w-[var(--sidebar-expanded)]",
      )}
    >
      <div className={cn("flex shrink-0 items-center", collapsed ? "h-[var(--shell-header)] justify-center px-1" : "gap-2 pb-2 pl-5 pr-3 pt-3")}>
        {!collapsed && (
          <Link href={home} className="min-w-0 flex-1 truncate">
            {brand}
          </Link>
        )}
        <SidebarCollapse collapsed={collapsed} onToggle={toggle} />
      </div>

      {/* Spans the sidebar, in line with the switcher and the pages below it. */}
      {!collapsed && consoleLabel && (
        <div className="px-3 pb-2">
          <p className="flex items-center justify-center gap-2 truncate rounded-control border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-muted">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-neon" />
            {consoleLabel}
          </p>
        </div>
      )}

      {college && !collapsed && <div className="px-3 pb-3">{college}</div>}

      <nav
        aria-label="Main"
        className={cn(
          "flex-1 overflow-y-auto overflow-x-hidden border-t border-line pb-6 pt-3 [scrollbar-width:thin]",
          collapsed ? "px-2" : "px-3",
        )}
      >
        <StaffNav groups={groups} collapsed={collapsed} />
      </nav>

      <div className={cn("mt-auto border-t border-line", collapsed ? "flex justify-center py-2" : "px-3 py-2")}>
        <AccountMenu viewer={viewer} compact={collapsed} />
      </div>
    </aside>
  );
}
