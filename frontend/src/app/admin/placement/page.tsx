import { ArrowRight, Buildings, Plus, UserGear, Warning } from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { Metadata } from "next";
import Link from "next/link";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { listPlacement } from "@/lib/server/directory";
import { listPlacementOfficers } from "@/lib/server/placement-officers";
import { primaryPlacementOrganization } from "@/lib/server/placement-org";
import { requireAdmin } from "@/lib/server/staff";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Placement setup" };

const ORGANISATION = "/admin/placement/departments";
const OFFICERS = "/admin/placement/officers";

const button = "inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-control px-4 text-[14px] font-medium transition-colors md:self-auto";

/** Platform-admin home for placement: the organisation, its tracks and who runs each (ADR-0089). */
export default async function AdminPlacementPage() {
  const staff = await requireAdmin();
  let data;
  let officers;
  try {
    // The officers are extra detail: if that read fails, the organisation and tracks still show.
    [data, officers] = await Promise.all([listPlacement(), listPlacementOfficers(staff.tenants).catch(() => null)]);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Placement" />
        <LoadError error={error} />
      </div>
    );
  }
  if (!data.readable) {
    return (
      <div className="animate-enter">
        <PageHeader title="Placement" />
        <LoadError error={new Error("placement organisations may not be listed by this account")} />
      </div>
    );
  }

  const organization = primaryPlacementOrganization(data);
  const extras = data.organizations.slice(1);
  const tracks = (organization?.departments ?? []).map((department) => ({
    ...department,
    // A platform-wide officer works every track.
    officers: officers?.filter((officer) => officer.scope_id === department.id || officer.scope_kind === "platform") ?? null,
  }));
  const people = officers ? new Set(officers.map((officer) => officer.principal_id)).size : null;
  const uncovered = officers ? tracks.filter((track) => track.officers?.length === 0).length : null;

  // The next thing placement needs, in the order it has to happen.
  const next = !organization
    ? { title: "Create the organisation.", text: "There is one for the whole platform. Tracks such as ELITE or HOPE hang off it.", href: ORGANISATION, cta: "Create organisation" }
    : tracks.length === 0
      ? { title: "Add the first track.", text: "Students of every college enrol under a placement department.", href: ORGANISATION, cta: "Add a department" }
      : uncovered
        ? { title: uncovered === 1 ? "One track has no officer." : `${uncovered} tracks have no officer.`, text: "Assign college staff to run each track.", href: OFFICERS, cta: "Assign officers" }
        : { title: officers ? "Every track is covered." : "Placement is set up.", text: officers ? "Officers see their own track's students in the placement console." : "The officer list did not load just now.", href: ORGANISATION, cta: "Manage tracks" };

  const figures = [
    { label: "Tracks", value: tracks.length },
    { label: "Officers", value: people ?? "–" },
    { label: "Tracks without an officer", value: uncovered ?? "–" },
  ];

  const links: { href: string; title: string; text: string; Icon: Icon }[] = [
    { href: ORGANISATION, title: "Organisation and departments", text: "Create the organisation and its tracks", Icon: Buildings },
    { href: OFFICERS, title: "Officers", text: "Assign staff to a track, or remove them", Icon: UserGear },
  ];

  return (
    // Edge to edge, like the Overview; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 sm:-mx-4">
      <div className="grid gap-3 xl:grid-cols-3">
        <section aria-label="Placement status" className={cn(card, "flex flex-col justify-between gap-6 overflow-hidden xl:col-span-2")}>
          <div className="flex flex-col gap-5 px-6 pt-6 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-muted">
                {organization ? (
                  <>
                    <span aria-hidden className={cn("size-2 rounded-full", organization.status === "active" ? "bg-success" : "bg-warning")} />
                    <span className="truncate text-ink">{organization.legal_name}</span>
                    <span aria-hidden>·</span>
                    <span className="font-mono text-[12px]">{organization.code}</span>
                    <span aria-hidden>·</span>
                    <span className="capitalize">{organization.status}</span>
                  </>
                ) : (
                  "Placement"
                )}
              </p>
              <h1 className="mt-3 font-[family-name:var(--font-display-serif)] text-[2.4rem] font-normal leading-[1.05] tracking-[-0.015em] text-ink [text-wrap:balance] sm:text-[3.2rem]">{next.title}</h1>
              <p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-muted [text-wrap:pretty]">{next.text}</p>
            </div>
            <Link href={next.href} className={cn(button, "bg-ink text-canvas hover:opacity-85")}>
              {next.cta}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <dl className="grid grid-cols-3 gap-px border-t border-line bg-line">
            {figures.map((figure) => (
              <div key={figure.label} className="flex flex-col-reverse justify-end bg-surface px-6 py-4">
                <dt className="mt-1.5 text-[12.5px] text-ink-subtle">{figure.label}</dt>
                <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav aria-label="Setup" className={cn(card, "flex flex-col overflow-hidden")}>
          <ul className="flex flex-1 flex-col divide-y divide-line">
            {links.map(({ href, title, text, Icon }) => (
              <li key={href} className="flex flex-1">
                <Link href={href} className="group flex w-full items-center gap-4 px-6 py-5 transition-colors hover:bg-hover">
                  <Icon aria-hidden className="size-5 shrink-0 text-neon-text" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium text-ink">{title}</span>
                    <span className="mt-0.5 block text-[12.5px] text-ink-muted">{text}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-3.5 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
          {extras.length > 0 && (
            <Link href={ORGANISATION} className="flex items-start gap-3 border-t border-line bg-warning-soft px-6 py-4 text-[12.5px] text-ink">
              <Warning aria-hidden weight="fill" className="mt-0.5 size-4 shrink-0 text-warning" />
              <span>
                {plural(extras.length, "extra organisation")} found. Only {organization?.legal_name} is used here: review or delete {extras.length === 1 ? "it" : "them"}.
              </span>
            </Link>
          )}
        </nav>

        <section aria-label="Tracks" className={cn(card, "flex flex-col overflow-hidden xl:col-span-3")}>
          <div className="flex items-start justify-between gap-4 px-6 py-5">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Tracks</h2>
              <p className="mt-1 text-[13px] text-ink-muted">Placement departments, shared by every college, and who runs them.</p>
            </div>
            <Link href={ORGANISATION} className="shrink-0 text-[13px] font-medium text-brand hover:underline">
              Manage
            </Link>
          </div>
          {tracks.length === 0 ? (
            <p className="grid flex-1 place-items-center border-t border-line px-6 py-10 text-center text-[13.5px] text-ink-muted">
              {organization ? "No tracks yet." : "Tracks appear once the organisation exists."}
            </p>
          ) : (
            // Cards fill each line, the last one included.
            <ul className="flex flex-wrap gap-3 border-t border-line p-3">
              {tracks.map((track) => (
                <li key={track.id} className="flex flex-[1_1_18rem] flex-col justify-between gap-5 rounded-surface border border-line p-5">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[15px] font-semibold text-ink">{track.name}</h3>
                      <p className="mt-0.5 font-mono text-[11.5px] text-ink-subtle">{track.code}</p>
                    </div>
                    {track.status !== "active" && <span className="shrink-0 text-[12px] capitalize text-warning">{track.status}</span>}
                  </div>
                  {track.officers === null ? (
                    <p className="text-[12.5px] text-ink-subtle">Officers did not load.</p>
                  ) : track.officers.length === 0 ? (
                    <Link href={OFFICERS} className="inline-flex items-center gap-1.5 self-start rounded-pill border border-dashed border-line-strong px-3 py-1.5 text-[12.5px] text-ink-muted transition-colors hover:bg-hover hover:text-ink">
                      <Plus aria-hidden className="size-3.5" />
                      Assign an officer
                    </Link>
                  ) : (
                    <ul aria-label={`Officers for ${track.name}`} className="flex flex-wrap gap-1.5">
                      {track.officers.map((officer) => (
                        <li key={officer.id} className="rounded-pill border border-neon/40 bg-neon/10 px-3 py-1 text-[12.5px] text-ink">
                          {officer.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
              <li className="flex flex-[1_1_18rem]">
                <Link href={ORGANISATION} className="flex w-full items-center justify-center gap-2 rounded-surface border border-dashed border-line-strong px-5 py-6 text-[13.5px] font-medium text-ink-muted transition-colors hover:bg-hover hover:text-ink">
                  <Plus aria-hidden className="size-4" />
                  Add another track
                </Link>
              </li>
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
