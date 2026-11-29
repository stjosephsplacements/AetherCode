"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CaretDown, List, Monitor, X } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ARTWORK, type ArtworkSlot } from "@/assets/cinematic";
import { cn } from "@/lib/utils";

/** Where a picture's subject is: its centre as fractions of the picture, and the picture's width in the preview, in percent. */
type Focus = { x: number; y: number; size: number };
type Item = { href: string; label: string; desc: string; art: ArtworkSlot; focus: Focus };
type Group = { label: string; items: Item[] };

const GROUPS: Group[] = [
  {
    label: "Product",
    items: [
      { href: "/#story", label: "How an exam runs", desc: "From a blank question to a released result", art: "examDay", focus: { x: 0.5, y: 0.33, size: 93 } },
      { href: "/help", label: "For students", desc: "Exams, practice and results", art: "practice", focus: { x: 0.78, y: 0.52, size: 150 } },
      { href: "/help", label: "For staff", desc: "Questions, exams and the live room", art: "roles", focus: { x: 0.74, y: 0.54, size: 150 } },
      { href: "/status", label: "Status", desc: "How the service is running now", art: "status", focus: { x: 0.79, y: 0.54, size: 122 } },
    ],
  },
  {
    label: "Resources",
    items: [
      { href: "/help", label: "Help center", desc: "Guides and answers", art: "help", focus: { x: 0.73, y: 0.51, size: 140 } },
      { href: "/security", label: "Security", desc: "Threat model and practices", art: "security", focus: { x: 0.7, y: 0.52, size: 125 } },
      { href: "/architecture", label: "Architecture", desc: "How AetherCode is built", art: "architecture", focus: { x: 0.21, y: 0.56, size: 135 } },
      { href: "/changelog", label: "Changelog", desc: "What shipped recently", art: "changelog", focus: { x: 0.21, y: 0.55, size: 145 } },
    ],
  },
];

const LINKS = [{ href: "/about", label: "About" }];

const tab = "relative z-10 flex h-9 items-center gap-1 rounded-pill px-3.5 text-[14px] transition-colors";

/**
 * The public header: a floating capsule on the page frame that tightens and turns solid once the page scrolls. A soft
 * pill follows the pointer along the links. Menus open on hover, click or keyboard and close on Escape, a click
 * outside, or focus leaving the header; on a phone the links fill the screen.
 */
export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pill, setPill] = useState({ left: 0, width: 0, on: false });
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const header = useRef<HTMLElement>(null);
  const menuId = useId();

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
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
    // A phone menu left open must not trap a window widened to desktop.
    const wide = window.matchMedia("(min-width: 768px)");
    const onWide = () => wide.matches && setMobile(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    wide.addEventListener("change", onWide);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
      wide.removeEventListener("change", onWide);
      clearTimeout(closeTimer.current);
    };
  }, []);

  // The page behind the phone menu stays where it was.
  useEffect(() => {
    if (!mobile) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [mobile]);

  const show = (label: string) => {
    clearTimeout(closeTimer.current);
    setOpen(label);
  };
  const follow = (element: HTMLElement) => setPill({ left: element.offsetLeft, width: element.offsetWidth, on: true });
  const leave = () => {
    setPill((current) => ({ ...current, on: false }));
    closeTimer.current = setTimeout(() => setOpen(null), 160);
  };
  const done = () => {
    setOpen(null);
    setMobile(false);
  };

  const group = GROUPS.find((item) => item.label === open);
  const raised = scrolled || Boolean(group) || mobile;

  return (
    <header
      ref={header}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(null);
      }}
      className="pointer-events-none sticky top-0 z-40 h-16 px-3 text-ink sm:px-6"
    >
      <div
        onMouseEnter={() => clearTimeout(closeTimer.current)}
        onMouseLeave={leave}
        className={cn("pointer-events-auto relative mx-auto h-full pt-2 transition-[max-width] duration-500 ease-out motion-reduce:transition-none", scrolled && !mobile ? "max-w-[56rem]" : "max-w-[69rem]")}
      >
        <div
          className={cn(
            "flex h-14 items-center rounded-pill border pl-5 pr-2 backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300",
            raised ? "border-line-strong bg-surface/90 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.8)]" : "border-line bg-surface/40",
          )}
        >
          <Link href="/" onClick={done} className="flex items-center gap-2.5 text-[15.5px] font-semibold tracking-[-0.01em]">
            <Image src="/4.png" alt="" width={18} height={18} priority className="logo-light object-contain" />
            <Image src="/3.png" alt="" width={18} height={18} priority className="logo-dark object-contain" />
            AetherCode
          </Link>

          <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 items-center md:flex">
            <span
              aria-hidden
              className={cn("absolute inset-y-0 left-0 rounded-pill bg-hover transition-[transform,width,opacity] duration-300 ease-out motion-reduce:transition-none", pill.on ? "opacity-100" : "opacity-0")}
              style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
            />
            {GROUPS.map((item) => {
              const active = open === item.label;
              const here = item.items.some((entry) => !entry.href.includes("#") && pathname.startsWith(entry.href));
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-expanded={active}
                  aria-controls={`${menuId}-${item.label}`}
                  onMouseEnter={(event) => {
                    follow(event.currentTarget);
                    show(item.label);
                  }}
                  onFocus={(event) => follow(event.currentTarget)}
                  // Hover has already opened it for a mouse, so only the keyboard (no click count) closes it here.
                  onClick={(event) => (active && event.detail === 0 ? setOpen(null) : show(item.label))}
                  className={cn(tab, active || here ? "text-ink" : "text-ink-muted hover:text-ink")}
                >
                  {item.label}
                  <CaretDown className={cn("size-3 transition-transform duration-300", active && "rotate-180")} />
                  {here && <span aria-hidden className="absolute inset-x-0 -bottom-0.5 mx-auto size-1 rounded-pill bg-brand" />}
                </button>
              );
            })}
            {LINKS.map((link) => {
              const here = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={here ? "page" : undefined}
                  onClick={done}
                  onMouseEnter={(event) => {
                    follow(event.currentTarget);
                    setOpen(null);
                  }}
                  onFocus={(event) => follow(event.currentTarget)}
                  className={cn(tab, here ? "text-ink" : "text-ink-muted hover:text-ink")}
                >
                  {link.label}
                  {here && <span aria-hidden className="absolute inset-x-0 -bottom-0.5 mx-auto size-1 rounded-pill bg-brand" />}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <Link
              href="/system-check"
              onClick={done}
              className="hidden h-10 items-center gap-2 rounded-pill px-3.5 text-[14px] text-ink-muted transition-colors hover:bg-hover hover:text-ink lg:flex"
            >
              <Monitor className="size-4" />
              <span className={cn(scrolled && "sr-only")}>Check my laptop</span>
            </Link>
            <Link href="/login" onClick={done} className="group flex h-10 items-center gap-2 rounded-pill bg-ink pl-4 pr-1.5 text-[14px] font-medium text-canvas transition-opacity hover:opacity-90">
              Sign in
              <span aria-hidden className="grid size-7 place-items-center rounded-pill bg-brand text-brand-ink transition-transform duration-300 group-hover:rotate-45">
                <ArrowUpRight className="size-3.5" />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMobile(!mobile)}
              aria-label={mobile ? "Close menu" : "Open menu"}
              aria-expanded={mobile}
              className="grid size-10 place-items-center rounded-pill text-ink-muted transition-colors hover:bg-hover hover:text-ink md:hidden"
            >
              {mobile ? <X className="size-5" /> : <List className="size-5" />}
            </button>
          </div>
        </div>

        {group && <MenuPanel key={group.label} id={`${menuId}-${group.label}`} group={group} onChoose={done} />}
      </div>

      {/* Phone menu: the whole screen under the bar. */}
      {mobile && (
        <nav aria-label="Main" data-lenis-prevent className="pointer-events-auto fixed inset-x-0 bottom-0 top-16 flex animate-fade flex-col overflow-y-auto bg-canvas px-6 pb-6 pt-4 md:hidden">
          {GROUPS.map((item) => (
            <div key={item.label} className="border-b border-line py-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-brand">{item.label}</p>
              <ul className="mt-2">
                {item.items.map((entry) => (
                  <li key={entry.label}>
                    <Link href={entry.href} onClick={done} className="group flex items-center justify-between gap-4 py-2">
                      <span className="heading text-[1.75rem] leading-tight text-ink">{entry.label}</span>
                      <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-subtle" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="py-4">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={done} className="flex items-center justify-between gap-4 py-2">
                <span className="heading text-[1.75rem] leading-tight text-ink">{link.label}</span>
                <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-subtle" />
              </Link>
            ))}
          </div>
          <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
            <Link href="/system-check" onClick={done} className="flex h-12 items-center justify-center gap-2 rounded-pill border border-line-strong text-[14px] font-medium text-ink">
              <Monitor className="size-4" /> Check laptop
            </Link>
            <Link href="/login" onClick={done} className="flex h-12 items-center justify-center gap-1.5 rounded-pill bg-ink text-[14px] font-medium text-canvas">
              Sign in <ArrowRight className="size-4" />
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

/**
 * A menu's window, as wide as the open bar and opaque, so the page never shows through the words: large links on the
 * left, the picture of the one pointed at on the right, and the laptop check underneath.
 */
function MenuPanel({ id, group, onChoose }: { id: string; group: Group; onChoose: () => void }) {
  const [peek, setPeek] = useState(group.items[0]!.label);
  const shown = group.items.find((item) => item.label === peek) ?? group.items[0]!;

  return (
    <div id={id} className="absolute inset-x-0 top-full hidden pt-2 md:block">
      <div className="animate-pop overflow-hidden rounded-panel border border-line-strong bg-canvas shadow-[0_40px_80px_-24px_rgb(0_0_0/0.95)]">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <ul className="flex flex-col p-2">
            {group.items.map((item) => {
              const on = item.label === shown.label;
              return (
                <li key={item.label} className="flex-1">
                  <Link
                    href={item.href}
                    onClick={onChoose}
                    onMouseEnter={() => setPeek(item.label)}
                    onFocus={() => setPeek(item.label)}
                    className={cn("group flex h-full items-center gap-4 rounded-surface px-4 py-3 transition-colors", on && "bg-surface")}
                  >
                    <span aria-hidden className={cn("h-8 w-[3px] shrink-0 rounded-pill transition-colors duration-300", on ? "bg-brand" : "bg-line")} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("heading block text-[1.6rem] leading-tight transition-colors", on ? "text-ink" : "text-ink-muted")}>{item.label}</span>
                      <span className="mt-0.5 block text-[13px] text-ink-subtle">{item.desc}</span>
                    </span>
                    <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-pill border transition-all duration-300", on ? "border-brand/50 text-brand" : "-translate-x-2 border-transparent opacity-0")}>
                      <ArrowUpRight className="size-4" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {/* Every picture is mounted, so moving along the list cross-fades instead of loading. */}
          <div aria-hidden className="relative min-h-[18rem] overflow-hidden border-l border-line bg-black">
            {group.items.map((item) => (
              <div key={item.label} className={cn("absolute inset-0 overflow-hidden transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none", item.label === shown.label ? "scale-100 opacity-100" : "scale-95 opacity-0")}>
                {/* The pictures sit to one side of their black frame, so each is moved until its subject is centred. */}
                <Image
                  src={ARTWORK[item.art]}
                  alt=""
                  unoptimized
                  className="absolute left-1/2 top-1/2 h-auto max-w-none"
                  style={{ width: `${item.focus.size}%`, transform: `translate(-${item.focus.x * 100}%, -${item.focus.y * 100}%)` }}
                />
              </div>
            ))}
          </div>
        </div>
        <Link href="/system-check" onClick={onChoose} className="group flex items-center gap-4 border-t border-line bg-surface px-6 py-3.5 transition-colors hover:bg-hover">
          <Monitor aria-hidden className="size-5 shrink-0 text-brand" />
          <span className="min-w-0 flex-1 text-[13.5px] text-ink-muted">
            <span className="font-medium text-ink">Exam coming up?</span> Run the check a day before, on the laptop you&apos;ll use.
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-brand">
            Check my laptop
            <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>
    </div>
  );
}
