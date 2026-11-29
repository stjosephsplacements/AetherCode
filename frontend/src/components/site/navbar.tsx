"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, CaretDown, ChartBar, Clock, Code, GraduationCap, List, Monitor, ShieldCheck, X } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; desc: string; icon: React.ComponentType<{ className?: string }> };
type Group = { label: string; items: Item[]; feature: { title: string; desc: string; href: string; cta: string } };

const GROUPS: Group[] = [
  {
    label: "Product",
    items: [
      { href: "/help", label: "For students", desc: "Exams, practice and results", icon: GraduationCap },
      { href: "/help", label: "For staff", desc: "Questions, exams and the live room", icon: BookOpen },
      { href: "/system-check", label: "Check my laptop", desc: "Make sure it's ready before the day", icon: Monitor },
      { href: "/status", label: "Status", desc: "How the service is running now", icon: ChartBar },
    ],
    feature: { title: "How an exam runs", desc: "From a blank question to a released result, in four steps.", href: "/#story", cta: "See the steps" },
  },
  {
    label: "Resources",
    items: [
      { href: "/help", label: "Help center", desc: "Guides and answers", icon: BookOpen },
      { href: "/architecture", label: "Architecture", desc: "How AetherCode is built", icon: Code },
      { href: "/changelog", label: "Changelog", desc: "What shipped recently", icon: Clock },
      { href: "/security", label: "Security", desc: "Threat model and practices", icon: ShieldCheck },
    ],
    feature: { title: "First exam soon?", desc: "Open the laptop check a day before, on the laptop you'll use.", href: "/system-check", cta: "Check my laptop" },
  },
];

const LINKS = [
  { href: "/security", label: "Security" },
  { href: "/about", label: "About" },
];

/**
 * The public header: a full-width bar whose content sits on the page frame.
 * Transparent at the top, it picks up a blurred canvas and a hairline once
 * the page scrolls. Menus open on hover, click or keyboard and
 * close on Escape or a click outside.
 */
export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const header = useRef<HTMLElement>(null);
  const menuId = useId();

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 8);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(null);
        setMobile(false);
      }
    };
    const onClick = (event: MouseEvent) => {
      if (header.current && !header.current.contains(event.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
      clearTimeout(closeTimer.current);
    };
  }, []);

  const show = useCallback((label: string) => {
    clearTimeout(closeTimer.current);
    setOpen(label);
  }, []);
  const hide = useCallback(() => {
    closeTimer.current = setTimeout(() => setOpen(null), 160);
  }, []);
  const done = () => {
    setOpen(null);
    setMobile(false);
  };

  const group = GROUPS.find((item) => item.label === open);
  const solid = scrolled || mobile || Boolean(group);

  return (
    <header
      ref={header}
      onMouseLeave={hide}
      className={cn(
        "sticky top-0 z-40 text-ink transition-[background-color,border-color,backdrop-filter] duration-300",
        solid ? "border-b border-line bg-canvas/80 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
        <Link href="/" onClick={done} className="flex items-center gap-2.5 text-[16px] font-semibold tracking-[-0.01em]">
          <Image src="/4.png" alt="" width={18} height={18} priority className="logo-light object-contain" />
          <Image src="/3.png" alt="" width={18} height={18} priority className="logo-dark object-contain" />
          AetherCode
        </Link>

        <nav aria-label="Main" className="ml-10 hidden items-center gap-1 md:flex">
          {GROUPS.map((item) => {
            const active = open === item.label;
            return (
              <button
                key={item.label}
                type="button"
                aria-expanded={active}
                aria-controls={`${menuId}-${item.label}`}
                onMouseEnter={() => show(item.label)}
                // Hover has already opened it for a mouse, so only the keyboard (no click count) closes it here.
                onClick={(event) => (active && event.detail === 0 ? setOpen(null) : show(item.label))}
                className={cn(
                  "flex h-9 items-center gap-1 rounded-control px-3 text-[14.5px] transition-colors",
                  active ? "text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {item.label}
                <CaretDown className={cn("size-3 transition-transform duration-300", active && "rotate-180")} />
              </button>
            );
          })}
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onMouseEnter={() => setOpen(null)}
              className={cn(
                "flex h-9 items-center rounded-control px-3 text-[14.5px] transition-colors",
                pathname.startsWith(link.href) ? "text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/system-check" className="hidden h-9 items-center px-3 text-[14.5px] text-ink-muted transition-colors hover:text-ink lg:flex">
            Check my laptop
          </Link>
          <Link
            href="/login"
            className="group flex h-9 items-center gap-1.5 rounded-pill bg-ink pl-4 pr-3.5 text-[14px] font-medium text-canvas transition-opacity hover:opacity-85"
          >
            Sign in
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobile(!mobile)}
            aria-label={mobile ? "Close menu" : "Open menu"}
            aria-expanded={mobile}
            className="grid size-9 place-items-center rounded-control text-ink-muted transition-colors hover:text-ink md:hidden"
          >
            {mobile ? <X className="size-5" /> : <List className="size-5" />}
          </button>
        </div>
      </div>

      {/* Desktop menu: a solid panel under the bar, the width of the frame. */}
      {group && (
        <div
          id={`${menuId}-${group.label}`}
          onMouseEnter={() => show(group.label)}
          onMouseLeave={hide}
          className="absolute inset-x-0 top-full hidden border-b border-line bg-canvas/95 backdrop-blur-xl md:block"
        >
          <div className="mx-auto grid max-w-6xl animate-fade grid-cols-[1fr_1fr_18rem] gap-2 px-6 py-6">
            {group.items.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={done}
                className="group flex items-start gap-3.5 rounded-control p-3 transition-colors hover:bg-hover"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-control border border-line text-ink-muted transition-colors group-hover:border-brand/50 group-hover:text-brand">
                  <item.icon className="size-[18px]" />
                </span>
                <span>
                  <span className="block text-[14.5px] font-medium text-ink">{item.label}</span>
                  <span className="mt-0.5 block text-[13px] text-ink-muted">{item.desc}</span>
                </span>
              </Link>
            ))}
            <Link
              href={group.feature.href}
              onClick={done}
              className="group row-span-2 row-start-1 flex flex-col justify-between rounded-panel border border-line bg-surface p-5 transition-colors [grid-column:3] hover:border-line-strong"
            >
              <span>
                <span className="heading block text-[1.5rem] leading-tight text-ink">{group.feature.title}</span>
                <span className="mt-2 block text-[13.5px] leading-relaxed text-ink-muted">{group.feature.desc}</span>
              </span>
              <span className="mt-6 flex items-center gap-1.5 text-[13.5px] font-medium text-brand">
                {group.feature.cta}
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>
        </div>
      )}

      {/* Phone menu: a flat sheet, every link one tap away. */}
      {mobile && (
        <nav aria-label="Main" className="max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-line px-6 pb-8 pt-2 md:hidden">
          {GROUPS.map((item) => (
            <div key={item.label} className="border-b border-line py-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-subtle">{item.label}</p>
              <div className="mt-2">
                {item.items.map((entry) => (
                  <Link key={entry.label} href={entry.href} onClick={done} className="block py-2 text-[16px] text-ink">
                    {entry.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <div className="border-b border-line py-4">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={done} className="block py-2 text-[16px] text-ink">
                {link.label}
              </Link>
            ))}
          </div>
          <Link href="/login" onClick={done} className="mt-6 flex h-11 items-center justify-center gap-1.5 rounded-pill bg-ink text-[15px] font-medium text-canvas">
            Sign in <ArrowRight className="size-4" />
          </Link>
        </nav>
      )}
    </header>
  );
}
