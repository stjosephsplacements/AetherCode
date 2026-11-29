"use client";

import { CaretDown } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { isResetPath } from "@/lib/auth-paths";
import { cn } from "@/lib/utils";

export type Consent = { functional: boolean; analytics: boolean; at: string };

const KEY = "aether-consent";
const OPEN_EVENT = "aether:cookie-settings";
const CHANGE_EVENT = "aether:consent";
const GA_ID = "G-HQ6HC7XJL0";

export function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Consent>;
    return { functional: value.functional === true, analytics: value.analytics === true, at: String(value.at ?? "") };
  } catch {
    return null;
  }
}

function saveConsent(choice: Omit<Consent, "at">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...choice, at: new Date().toISOString() }));
  } catch {
    // Storage blocked: the choice still applies for this page.
  }
  if (!choice.functional) document.cookie = "aether-theme=; path=/; max-age=0";
  // A loaded script cannot be unloaded; this is Google's switch to stop it sending.
  Object.assign(window, { [`ga-disable-${GA_ID}`]: !choice.analytics });
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Opens the preference center; the footer's "Cookie settings" calls this. */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// The snapshot must be stable between renders, so compare the raw string.
let lastRaw: string | null | undefined;
let lastConsent: Consent | null = null;
function snapshot(): Consent | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastConsent = readConsent();
  }
  return lastConsent;
}

/** The stored choice; undefined while rendering on the server. */
export function useConsent(): Consent | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}

// What each category stores, in step with the table on the privacy page.
const CATEGORIES = [
  {
    key: "essential",
    title: "Essential",
    body: "Keep you signed in, protect forms from forgery and keep your exam session secure. These are always on.",
    stored: [
      ["ac_access, ac_refresh, ac_viewer", "Keep you signed in"],
      ["ac_must_change", "Asks you to replace a password staff set"],
      ["aether-consent", "Remembers this choice"],
    ],
  },
  {
    key: "functional",
    title: "Functional",
    body: "Remember your theme and editor preferences on this device.",
    stored: [["aether-theme, editor settings", "Your theme and editor preferences"]],
  },
  {
    key: "analytics",
    title: "Analytics",
    body: "Google Analytics and Umami count page visits so we can see which pages help. Attempt and student IDs are removed before anything is sent.",
    stored: [
      ["_ga (Google Analytics)", "Counts visits"],
      ["Umami", "Counts visits"],
    ],
  },
] as const;

// Accepting and refusing look the same, so neither choice is the easier one.
const choiceClass =
  "inline-flex h-11 items-center justify-center rounded-control border border-line-strong px-4 text-[14.5px] font-medium text-ink transition-colors hover:border-ink-subtle hover:bg-hover";
const serif = "font-[family-name:var(--font-display-serif)] font-normal tracking-[-0.01em]";

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-pill border transition-colors duration-200", checked ? "border-brand bg-brand" : "border-line-strong bg-hover")}
    >
      <span
        className={cn(
          "absolute top-[3px] size-5 rounded-full transition-[left,background-color] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
          checked ? "left-[23px] bg-brand-ink" : "left-[3px] bg-ink-subtle",
        )}
      />
    </button>
  );
}

/** The first-visit banner, the preference center and the analytics it gates. */
export function ConsentManager() {
  const consent = useConsent();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ functional: false, analytics: false });

  useEffect(() => {
    const show = () => {
      const current = readConsent();
      setDraft({ functional: current?.functional ?? false, analytics: current?.analytics ?? false });
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  // Never cover a running exam; nothing optional loads until a choice is made.
  const inExam = pathname.startsWith("/student/attempts/");
  const showBanner = consent === null && !inExam && !open;
  const decide = (choice: Omit<Consent, "at">) => {
    saveConsent(choice);
    setOpen(false);
  };

  return (
    <>
      {consent?.analytics && !isResetPath(pathname) && <Analytics />}

      {showBanner && (
        <div
          data-consent
          role="region"
          aria-label="Cookie choices"
          className="fixed inset-x-3 bottom-3 z-40 animate-pop sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[440px]"
        >
          <div className="rounded-panel border border-line-strong bg-surface p-5 text-ink shadow-[var(--shadow-overlay)] sm:p-6">
            <p className={cn(serif, "text-[1.5rem] leading-tight")}>Your cookies, your call.</p>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
              Essential cookies keep you signed in. With your OK we also remember your preferences and count visits.{" "}
              <Link href="/privacy#cookies" className="text-ink underline decoration-brand underline-offset-4">
                Read more
              </Link>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" className={choiceClass} onClick={() => decide({ functional: false, analytics: false })}>
                Essential only
              </button>
              <button type="button" className={choiceClass} onClick={() => decide({ functional: true, analytics: true })}>
                Accept all
              </button>
            </div>
            <button
              type="button"
              className="mt-2 w-full rounded-control py-2 text-[13.5px] text-ink-muted transition-colors hover:bg-hover hover:text-ink"
              onClick={() => {
                setDraft({ functional: false, analytics: false });
                setOpen(true);
              }}
            >
              Choose what to allow
            </button>
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          data-consent
          title="Cookie settings"
          description="Choose what AetherCode may store on this device. You can change this any time from the footer."
        >
          <div className="min-h-0 overflow-y-auto px-6 py-5">
            <ul className="divide-y divide-line rounded-panel border border-line">
              {CATEGORIES.map((category) => (
                <li key={category.key} className="p-5">
                  <div className="flex items-center justify-between gap-6">
                    <p className="text-[15.5px] font-medium text-ink">{category.title}</p>
                    {category.key === "essential" ? (
                      <span className="rounded-pill bg-brand-soft px-3 py-1 text-[12.5px] font-medium text-brand">Always on</span>
                    ) : (
                      <Toggle label={category.title} checked={draft[category.key]} onChange={(value) => setDraft((current) => ({ ...current, [category.key]: value }))} />
                    )}
                  </div>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">{category.body}</p>
                  <details className="group mt-3">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-[13px] text-ink-subtle transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                      What is stored
                      <CaretDown aria-hidden className="size-3.5 transition-transform group-open:rotate-180" />
                    </summary>
                    <dl className="mt-3 space-y-2 border-l border-line pl-4 text-[13px]">
                      {category.stored.map(([name, purpose]) => (
                        <div key={name}>
                          <dt className="break-words font-mono text-[12px] text-ink">{name}</dt>
                          <dd className="text-ink-subtle">{purpose}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] text-ink-subtle">
              The full list is in the{" "}
              <Link href="/privacy#cookies" onClick={() => setOpen(false)} className="text-ink underline decoration-brand underline-offset-4">
                privacy policy
              </Link>
              .
            </p>
          </div>
          <footer className="grid grid-cols-2 gap-3 border-t border-line bg-hover/40 px-6 py-4 [&>button]:!rounded-[8px]">
            <button type="button" className={choiceClass} onClick={() => decide({ functional: false, analytics: false })}>
              Essential only
            </button>
            <button type="button" className={choiceClass} onClick={() => decide({ functional: true, analytics: true })}>
              Accept all
            </button>
            <button
              type="button"
              className="col-span-2 inline-flex h-11 items-center justify-center rounded-control bg-ink px-5 text-[14.5px] font-medium text-canvas transition-opacity hover:opacity-85"
              onClick={() => decide(draft)}
            >
              Save choices
            </button>
          </footer>
        </DialogContent>
      </Dialog>
    </>
  );
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

type Umami = { track: (payload: (props: Record<string, unknown>) => Record<string, unknown>) => void };

/** GA4 and Umami, loaded only after the visitor opts in. IDs in paths are redacted for both. */
function Analytics() {
  const pathname = usePathname();
  const [umamiReady, setUmamiReady] = useState(false);

  useEffect(() => {
    if (!umamiReady) return;
    const umami = (window as Window & { umami?: Umami }).umami;
    const url = pathname.replace(UUID, ":id");
    umami?.track((props) => ({ ...props, url, referrer: "" }));
  }, [pathname, umamiReady]);

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          var redacted = window.location.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id");
          gtag('config', '${GA_ID}', {
            page_path: redacted,
            page_location: window.location.origin + redacted,
            anonymize_ip: true
          });
        `}
      </Script>
      {/* Auto-tracking would send raw paths; each page view is tracked above instead. */}
      <Script
        src="https://analytics-aethercode.stjosephsplacements.in/script.js"
        data-website-id="b476ff2a-f844-48b6-9bb2-1e9d0a68d001"
        data-auto-track="false"
        strategy="afterInteractive"
        onReady={() => setUmamiReady(true)}
      />
    </>
  );
}
