import { ArrowLeft } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { InstitutionMark } from "@/components/institution-mark";
import type { Brand as CollegeBrand } from "@/lib/server/branding";
import { SITE } from "@/lib/site";
import { Artwork } from "./artwork";
import { AuthNotice } from "./auth-fields";

const LINKS = [
  { href: "/system-check", label: "Check my laptop" },
  { href: "/help", label: "Help" },
  { href: "/status", label: "Status" },
  { href: "/security", label: "Security" },
];

/**
 * The page shell for signing in and for passwords: the door on one side, the
 * form on the other. Narrow screens show the form under a small picture.
 * Always dark, like the public site.
 */
export function AuthCard({
  title,
  lead,
  back = { href: "/", label: "Home" },
  footnote,
  brand,
  children,
}: {
  /** The operator's logos and name, centred in the top bar (ADR-0098). */
  brand?: CollegeBrand;
  title: string;
  lead: ReactNode;
  /** `null` leaves no way back, for a step that must be finished. */
  back?: { href: string; label: string } | null;
  footnote?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main data-theme="dark" data-force-dark className="ascii grid min-h-dvh bg-canvas text-ink lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line lg:block">
        <Artwork slot="signIn" priority contain className="absolute! inset-x-0 bottom-28 top-16" />
        <div className="absolute inset-x-0 bottom-0 px-12 pb-12">
          <p className="heading text-[2.4rem] leading-[1.05] text-ink">{SITE.tagline}</p>
          <p className="mt-2 text-[15px] text-ink-muted">Calm, fair coding exams and practice for colleges.</p>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col px-6 sm:px-10">
        <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 py-6">
          <Link href="/" className="justify-self-start">
            <Brand />
          </Link>
          <InstitutionMark brand={brand} className="max-w-[36vw] lg:max-w-[16rem]" />
          {back && (
            <Link href={back.href} className="group col-start-3 inline-flex items-center gap-1.5 justify-self-end text-[14px] text-ink-muted transition-colors hover:text-ink">
              <ArrowLeft aria-hidden className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
              {back.label}
            </Link>
          )}
        </header>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-8">
          <Artwork slot="signIn" contain className="mx-auto mb-4 h-36 w-full lg:hidden" />
          <h1 className="heading text-[2.6rem] leading-[1.05] text-ink sm:text-[3rem]">{title}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{lead}</p>
          <div className="mt-8">{children}</div>
          {footnote && <p className="mt-8 border-t border-line pt-5 text-[13.5px] leading-relaxed text-ink-subtle">{footnote}</p>}
        </div>

        <nav aria-label="Quick links" className="flex flex-wrap justify-center gap-x-6 gap-y-2 py-6 text-[13px] text-ink-subtle">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="transition-colors hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}

/** Shown on the forgot and reset pages where the operator has not set up reset by email. */
export function ResetUnavailable() {
  return <AuthNotice>Password reset by email is not set up on this site. Ask your exam administrator or faculty to reset your password.</AuthNotice>;
}
