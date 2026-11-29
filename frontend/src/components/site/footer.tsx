import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { CookieSettingsLink, ThemeSwitch } from "./footer-controls";

const FOOTER_COLUMNS = [
  {
    title: "Students",
    links: [
      { href: "/help", label: "Help center" },
      { href: "/system-check", label: "System check" },
      { href: "/changelog", label: "Changelog" },
      { href: "/login", label: "Sign in" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/security", label: "Security" },
      { href: "/architecture", label: "Architecture" },
      { href: "/status", label: "Status" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/security", label: "Report a vulnerability" },
      { href: "/about#licensing", label: "Licensing" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of use" },
    ],
  },
];

/**
 * The site-wide footer: link columns and the operator line. Compact keeps one
 * quiet row for the app.
 */
export function Footer({ compact = false }: { compact?: boolean }) {
  const year = new Date().getFullYear();
  if (compact) {
    return (
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8">
          <p className="max-w-[60ch] text-[12.5px] leading-relaxed text-ink-subtle">
            © {year} {SITE.operator}
          </p>
          <div className="flex items-center gap-4 text-[13px]">
            <Link href="/privacy" className="text-ink-muted hover:text-ink">Privacy</Link>
            <Link href="/terms" className="text-ink-muted hover:text-ink">Terms</Link>
            <Link href="/help" className="text-ink-muted hover:text-ink">Help</Link>
            <CookieSettingsLink />
            <ThemeSwitch />
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="relative overflow-hidden border-t border-line">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 py-16 md:grid-cols-4 lg:grid-cols-[1.7fr_repeat(4,1fr)]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <Image src="/4.png" alt="" width={22} height={22} className="logo-light object-contain" />
              <Image src="/3.png" alt="" width={22} height={22} className="logo-dark object-contain" />
              <span className="text-[18px] font-semibold tracking-[-0.01em] text-ink">AetherCode</span>
            </Link>
            <p className="mt-4 max-w-[28ch] text-[15px] leading-relaxed text-ink-muted">Calm, fair coding exams and practice for colleges.</p>
            <Link href="/status" className="mt-7 inline-flex items-center gap-2 rounded-pill border border-line px-3 py-1.5 text-[13px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink">
              <span aria-hidden className="size-1.5 rounded-full bg-success" /> Service status
            </Link>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="text-[14px] font-medium text-ink">{column.title}</p>
              <ul className="mt-5 space-y-3 text-[14px]">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="text-ink-muted transition-colors hover:text-ink">
                      {link.label}
                    </Link>
                  </li>
                ))}
                {column.title === "Legal" && (
                  <li>
                    <CookieSettingsLink />
                  </li>
                )}
              </ul>
            </nav>
          ))}
        </div>
        <p className="border-t border-line py-6 text-[13px] text-ink-subtle">
          © {year} {SITE.operatorShort}.
        </p>
      </div>
      <Wordmark />
    </footer>
  );
}

/**
 * The full lockup, mark and name, across the page's content width, sinking
 * into the foot of the page: white at the top, gone before its baseline. SVG,
 * so it is sharp at any width.
 */
function Wordmark() {
  return (
    <div aria-hidden className="pointer-events-none mx-auto max-w-6xl select-none px-6 pt-6">
      <svg viewBox="0 0 1104 128" className="block w-full">
        <defs>
          <linearGradient id="wordmark-ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="132">
            <stop offset="0" stopColor="var(--ink)" stopOpacity="0.85" />
            <stop offset="0.55" stopColor="var(--ink)" stopOpacity="0.34" />
            <stop offset="0.95" stopColor="var(--ink)" stopOpacity="0" />
          </linearGradient>
          {/* The logo file is the mark; used as a mask it takes the same fade as the name. */}
          <mask id="wordmark-mark" maskUnits="userSpaceOnUse" x="0" y="0" width="160" height="160">
            <image href="/3.png" x="-16" y="3" width="160" height="160" />
          </mask>
        </defs>
        <rect width="160" height="160" fill="url(#wordmark-ink)" mask="url(#wordmark-mark)" />
        <text
          x="158"
          y="137"
          textLength="944"
          lengthAdjust="spacing"
          fill="url(#wordmark-ink)"
          style={{ font: "700 178px var(--font-sans)", letterSpacing: "-0.045em" }}
        >
          AetherCode
        </text>
      </svg>
    </div>
  );
}
