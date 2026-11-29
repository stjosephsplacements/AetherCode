"use client";

import { DownloadSimple, MagnifyingGlass } from "@phosphor-icons/react/ssr";
import { useDeferredValue, useMemo, useState } from "react";
import { Select } from "@/components/staff/form";
import { Pager } from "@/components/staff/pager";
import { Button } from "@/components/ui/button";
import { paginate } from "@/lib/paginate";
import { cn } from "@/lib/utils";
import { StudentActions } from "../students/panels";
import { RoleEditor, type RoleChip } from "./roles";

export type StaffRow = {
  collegeId: string;
  collegeName: string;
  principalId: string;
  displayName: string;
  username: string;
  email?: string;
  status: string;
  roles: RoleChip[];
  roleTypes: string[];
  departments: { id: string; name: string }[];
  batches: { id: string; name: string; departmentId: string }[];
};

type PlacementOption = { id: string; name: string };

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const content = rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? "").replace(/"/g, '""');
          return `"${text}"`;
        })
        .join(","),
    )
    .join("\r\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const card = "min-w-0 overflow-hidden rounded-panel border border-line bg-surface";

export function StaffFilter({
  staffRows,
  placementList,
  severalColleges,
  currentPage,
}: {
  staffRows: StaffRow[];
  placementList: PlacementOption[];
  severalColleges: boolean;
  currentPage?: string;
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const totalCount = staffRows.length;
  const facultyCount = staffRows.filter((row) => row.roleTypes.includes("department_user")).length;
  const adminCount = staffRows.filter((row) => row.roleTypes.includes("college_admin")).length;
  const mentorCount = staffRows.filter((row) => row.roleTypes.includes("mentor")).length;
  const placementCount = staffRows.filter((row) => row.roleTypes.includes("placement_user")).length;
  const disabledCount = staffRows.filter((row) => row.status !== "active").length;

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return staffRows.filter((row) => {
      if (roleFilter !== "all" && !row.roleTypes.includes(roleFilter)) return false;
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.displayName.toLowerCase().includes(q) ||
        row.username.toLowerCase().includes(q) ||
        (row.email && row.email.toLowerCase().includes(q)) ||
        row.roles.some((role) => role.label.toLowerCase().includes(q))
      );
    });
  }, [staffRows, deferredQuery, roleFilter, statusFilter]);

  const paged = paginate(filtered, currentPage);
  const hasActiveFilters = Boolean(query.trim() || roleFilter !== "all" || statusFilter !== "all");

  function exportFiltered() {
    const header = ["Name", "Username", "Email", "Status", ...(severalColleges ? ["College"] : []), "Roles"];
    const data = filtered.map((row) => [
      row.displayName,
      row.username,
      row.email ?? "",
      row.status,
      ...(severalColleges ? [row.collegeName] : []),
      row.roles.map((role) => role.label).join("; "),
    ]);
    downloadCsv(`staff-export-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...data]);
  }

  const clearAllFilters = () => {
    setQuery("");
    setRoleFilter("all");
    setStatusFilter("all");
  };

  const figures = [
    { label: "Staff", value: totalCount },
    { label: "Faculty", value: facultyCount },
    { label: "Mentors", value: mentorCount },
    { label: "Placement officers", value: placementCount },
    { label: "College administrators", value: adminCount },
    { label: "Sign-in disabled", value: disabledCount },
  ];

  return (
    <>
      <dl className={cn(card, "flex flex-wrap gap-px bg-line")}>
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-1 basis-36 flex-col-reverse justify-end bg-surface px-6 py-4">
            <dt className="mt-1.5 text-[12.5px] text-ink-muted">{figure.label}</dt>
            <dd className="text-[2.1rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-label="Staff directory" className={card}>
        <div className="flex flex-wrap items-center gap-3 px-6 py-3">
          <div className="relative min-w-[14rem] flex-1">
            <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, username or role"
              aria-label="Search staff"
              className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15"
            />
          </div>
          <Select aria-label="Filter by role" size="sm" className="w-44" value={roleFilter} onValueChange={setRoleFilter}>
            <option value="all">All roles</option>
            <option value="department_user">Faculty</option>
            <option value="mentor">Mentor</option>
            <option value="placement_user">Placement officer</option>
            <option value="college_admin">College admin</option>
          </Select>
          <Select aria-label="Filter by status" size="sm" className="w-36" value={statusFilter} onValueChange={setStatusFilter}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </Select>
          <Button variant="secondary" size="sm" onClick={exportFiltered} disabled={filtered.length === 0} title="Export the staff shown to CSV">
            <DownloadSimple className="size-3.5" />
            Export
          </Button>
          {hasActiveFilters && (
            <button type="button" onClick={clearAllFilters} className="text-[13px] font-medium text-brand hover:underline">
              Clear filters
            </button>
          )}
          <p className="ml-auto text-[12.5px] tabular-nums text-ink-subtle" aria-live="polite">
            {filtered.length} of {totalCount}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="border-t border-line px-6 py-12 text-center">
            <h2 className="font-[family-name:var(--font-display-serif)] text-[2rem] leading-tight text-ink">{hasActiveFilters ? "No matches." : "No staff yet."}</h2>
            <p className="mt-2 text-[14px] text-ink-muted">{hasActiveFilters ? "Nothing matches the current filters." : "Create or import a staff account to get started."}</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line border-t border-line">
              {paged.rows.map((row) => (
                <li
                  key={`${row.collegeId}-${row.principalId}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 px-6 py-3.5 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_9rem_2rem]"
                >
                  <div className="order-1 flex min-w-0 items-center gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-semibold text-ink" title={row.displayName}>
                        {row.displayName}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[12px] text-ink-subtle" title={row.email ?? row.username}>
                        {row.username}
                      </p>
                      {row.email && row.email !== row.username && <p className="truncate text-[12px] text-ink-subtle">{row.email}</p>}
                      {severalColleges && <p className="truncate text-[12px] text-ink-subtle">{row.collegeName}</p>}
                    </div>
                  </div>
                  <div className="order-3 col-span-2 min-w-0 lg:order-2 lg:col-span-1">
                    <RoleEditor
                      collegeId={row.collegeId}
                      principalId={row.principalId}
                      name={row.displayName}
                      roles={row.roles}
                      departments={row.departments}
                      batches={row.batches}
                      placements={placementList}
                    />
                  </div>
                  <p className={cn("order-4 col-span-2 flex items-center gap-1.5 text-[12.5px] lg:order-3 lg:col-span-1", row.status === "active" ? "text-ink-muted" : "text-danger")}>
                    <span aria-hidden className={cn("size-1.5 rounded-full", row.status === "active" ? "bg-success" : "bg-danger")} />
                    {row.status === "active" ? "Can sign in" : "Sign-in disabled"}
                  </p>
                  <div className="order-2 justify-self-end lg:order-4">
                    <StudentActions principalId={row.principalId} username={row.username} collegeId={row.collegeId} status={row.status} />
                  </div>
                </li>
              ))}
            </ul>
            {paged.pages > 1 && (
              <div className="border-t border-line px-6 py-3.5 [&>nav]:mt-0">
                <Pager meta={paged} noun="staff" />
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
