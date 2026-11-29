import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Buildings,
  CalendarBlank,
  ChartBar,
  Chats,
  Check,
  GraduationCap,
  House,
  NotePencil,
  Palette,
  Pulse,
  Question,
  Rocket,
  Scroll,
  ShieldCheck,
  Trophy,
  UserGear,
  Users,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { CollegeLink } from "@/components/college-link";
import { COLLEGE_PARTS, type CollegePart, doneParts } from "@/lib/admin-setup";
import { collegeHref } from "@/lib/links";
import { collegeReadiness } from "@/lib/server/readiness";
import { TENANT_COOKIE, requireAdmin } from "@/lib/server/staff";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Explore" };

type Destination = { href: string; label: string; text: string; Icon: Icon; part?: CollegePart["key"] };

/** One college's pages, grouped as its sidebar groups them. */
const GROUPS: { label: string; pages: Destination[] }[] = [
  {
    label: "Set up",
    pages: [
      { href: "/staff/departments", label: "Departments", text: "The college's departments", Icon: Buildings, part: "departments" },
      { href: "/staff/departments/batches", label: "Batches", text: "Years of each department", Icon: GraduationCap, part: "batches" },
      { href: "/staff/students", label: "Students", text: "Enrol, import and manage", Icon: Users, part: "students" },
      { href: "/staff/branding", label: "Branding", text: "Name, logos and accent", Icon: Palette },
    ],
  },
  {
    label: "People",
    pages: [
      { href: "/staff/accounts", label: "Staff accounts", text: "Who works in the college", Icon: UserGear },
      { href: "/staff/roles", label: "Roles", text: "What each kind of staff may do", Icon: ShieldCheck },
      { href: "/staff/permissions", label: "Permissions", text: "Extra access for one person", Icon: ShieldCheck },
    ],
  },
  {
    label: "Assess",
    pages: [
      { href: "/staff/questions", label: "Questions", text: "The shared question bank", Icon: BookOpen },
      { href: "/staff/exams", label: "Exams", text: "Create, publish and monitor", Icon: NotePencil, part: "exams" },
      { href: "/staff/calendar", label: "Calendar", text: "Exam windows by date", Icon: CalendarBlank },
      { href: "/staff/proctor-policies", label: "Proctor policies", text: "Lockdown and webcam rules", Icon: ShieldCheck },
      { href: "/staff/analytics", label: "Analytics", text: "Scores and performance", Icon: ChartBar },
      { href: "/staff/community", label: "Community", text: "Blogs and moderation", Icon: Chats },
      { href: "/staff/contests", label: "Contests", text: "College contests", Icon: Trophy },
    ],
  },
  {
    label: "Run",
    pages: [
      { href: "/staff", label: "Dashboard", text: "Live exams and activity", Icon: House },
      { href: "/staff/get-started", label: "Get started", text: "The setup checklist", Icon: Rocket },
      { href: "/staff/status", label: "System status", text: "Services and grading queue", Icon: Pulse },
      { href: "/staff/audit", label: "Audit log", text: "What staff changed", Icon: Scroll },
      { href: "/staff/help", label: "FAQ and guides", text: "How things work", Icon: Question },
    ],
  },
];

/** Placement is set up once for every college; officers work in /placement (ADR-0089). */
const PLACEMENT: { href: string; label: string; Icon: Icon }[] = [
  { href: "/admin/placement", label: "Placement setup", Icon: Briefcase },
  { href: "/admin/placement/departments", label: "Organisation", Icon: Buildings },
  { href: "/admin/placement/officers", label: "Officers", Icon: UserGear },
];

/**
 * Platform administrators pick a college on the left and open its real /staff pages on the right,
 * with that college as context.
 */
export default async function AdminExplorePage({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const staff = await requireAdmin();
  const requested = (await searchParams).college;
  const working = (await cookies()).get(TENANT_COOKIE)?.value;
  const colleges = await collegeReadiness(staff.tenants);
  // The one asked for, else the one being worked in, else the first: there is always a college to show.
  const selected = [requested, working].map((id) => staff.tenants.find((tenant) => tenant.id === id)).find(Boolean) ?? staff.tenants[0] ?? null;
  const readiness = colleges.find((college) => college.id === selected?.id) ?? null;
  const active = staff.tenants.filter((tenant) => tenant.status === "active").length;

  return (
    // Fills the work area edge to edge, like the Overview.
    <div className="animate-enter -mb-12 -mt-4 flex min-h-[calc(100%+4rem)] flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Explore</h1>
        <p className="text-[13px] text-ink-muted">
          {staff.tenants.length ? `${plural(staff.tenants.length, "college")}, ${active} active. Pick one and open any of its pages.` : "Open any college's pages from here."}
        </p>
      </header>

      <div className="grid flex-1 gap-3 lg:grid-cols-[18rem_minmax(0,1fr)]">
        {/* On a phone the two lists join the page grid, so placement can follow the college's pages. */}
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
          <nav aria-label="Colleges" className={cn(card, "flex flex-1 flex-col overflow-hidden")}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Colleges</h2>
              <Link href="/admin/colleges" className="text-[13px] font-medium text-brand hover:underline">
                Manage
              </Link>
            </div>
            {colleges.length === 0 ? (
              <p className="border-t border-line px-5 py-6 text-[13.5px] text-ink-muted">None yet.</p>
            ) : (
              // A long list scrolls in place, so the pages stay in view.
              <ul className="max-h-80 flex-1 space-y-1 overflow-y-auto border-t border-line p-2 lg:max-h-[calc(100dvh-22rem)]">
                {colleges.map((college) => {
                  const here = college.id === selected?.id;
                  const done = doneParts(college);
                  return (
                    <li key={college.id}>
                      <Link
                        href={`/admin/explore?college=${encodeURIComponent(college.id)}`}
                        scroll={false}
                        aria-current={here ? "page" : undefined}
                        className={cn("flex items-center gap-3 rounded-control border p-2.5 transition-colors", here ? "border-neon/40 bg-neon/10" : "border-transparent hover:bg-hover")}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-ink">{college.name}</span>
                          <span className="mt-1.5 flex gap-1" role="img" aria-label={`${done} of ${COLLEGE_PARTS.length} setup parts added`}>
                            {COLLEGE_PARTS.map((part) => (
                              <span key={part.key} className={cn("h-1 flex-1 rounded-pill", college.parts[part.key] ? "bg-neon" : "bg-line-strong")} />
                            ))}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </nav>

          <nav aria-label="Placement setup" className={cn(card, "order-last overflow-hidden lg:order-none")}>
            <div className="px-5 py-4">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Placement</h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">Set up once, for every college.</p>
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {PLACEMENT.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link href={href} className="group flex items-center gap-3 px-5 py-2.5 text-[13.5px] font-medium text-ink transition-colors hover:bg-hover">
                    <Icon aria-hidden className="size-4 shrink-0 text-neon-text" />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <ArrowRight aria-hidden className="size-3.5 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {!selected || !readiness ? (
          <section aria-label="No colleges" className={cn(card, "grid place-items-center px-6 py-16 text-center")}>
            <div>
              <p className="font-[family-name:var(--font-display-serif)] text-[2.2rem] leading-tight text-ink">Add your first college.</p>
              <p className="mx-auto mt-2 max-w-[46ch] text-[14px] text-ink-muted">Its departments, students and exams open from here once it exists.</p>
              <Link href="/admin/colleges" className="mt-6 inline-flex h-10 items-center gap-2 rounded-control bg-ink px-4 text-[14px] font-medium text-canvas transition-opacity hover:opacity-85">
                Add a college
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </section>
        ) : (
          <section aria-label={selected.display_name} className={cn(card, "flex flex-col overflow-hidden")}>
            <div className="flex flex-col gap-4 p-6 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-2.5 text-[13px] text-ink-muted">
                  <span aria-hidden className={cn("size-2 rounded-full", selected.status === "active" ? "bg-success" : "bg-warning")} />
                  <span className="capitalize">{selected.status}</span>
                  <span aria-hidden>·</span>
                  <span className="truncate font-mono text-[12px]">{selected.slug}</span>
                  <span aria-hidden>·</span>
                  <span className="whitespace-nowrap">
                    {doneParts(readiness)} of {COLLEGE_PARTS.length} set up
                  </span>
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-display-serif)] text-[2.2rem] font-normal leading-[1.1] tracking-[-0.015em] text-ink [text-wrap:balance] sm:text-[2.8rem]">
                  {selected.display_name}
                </h2>
              </div>
              <CollegeLink
                href={collegeHref("/staff", selected.id)}
                className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-control bg-ink px-4 text-[14px] font-medium text-canvas transition-opacity hover:opacity-85 md:self-auto"
              >
                Open workspace
                <ArrowRight aria-hidden className="size-4" />
              </CollegeLink>
            </div>

            {GROUPS.map((group) => (
              <div key={group.label} className="flex flex-1 flex-col border-t border-line xl:flex-row">
                <h3 className="shrink-0 px-6 pt-4 text-[12.5px] font-medium text-ink-muted xl:w-28 xl:py-4">{group.label}</h3>
                {/* Tiles stretch to fill every line, the last one included. */}
                <ul className="flex flex-1 flex-wrap gap-2 p-3">
                  {group.pages.map(({ href, label, text, Icon, part }) => {
                    const added = part ? readiness.parts[part] : null;
                    return (
                      <li key={href} className="flex-[1_1_13rem]">
                        <CollegeLink
                          href={collegeHref(href, selected.id)}
                          className="group flex h-full flex-col justify-between gap-2 rounded-control border border-line px-4 py-3 transition-colors hover:border-line-strong hover:bg-hover"
                        >
                          <span className="flex min-h-5 items-center justify-between gap-2">
                            <Icon aria-hidden className="size-5 shrink-0 text-neon-text" />
                            {added === true && (
                              <span className="shrink-0 text-neon-text">
                                <Check aria-hidden weight="bold" className="size-3.5" />
                                <span className="sr-only">added</span>
                              </span>
                            )}
                            {added === false && <span className="shrink-0 rounded-pill border border-dashed border-line-strong px-2 py-0.5 text-[11px] text-ink-muted">Missing</span>}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13.5px] font-medium text-ink">{label}</span>
                            <span className="mt-0.5 block text-[12px] leading-snug text-ink-muted">{text}</span>
                          </span>
                        </CollegeLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
