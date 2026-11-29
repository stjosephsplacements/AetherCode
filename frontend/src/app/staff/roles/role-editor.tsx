"use client";

import { CaretDown, CaretRight, Plus } from "@phosphor-icons/react/ssr";
import { useActionState, useState } from "react";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { ActionForm, Checkbox, Field, FormMessage, Select, TextInput, initialActionState } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, modalForm } from "@/components/ui/dialog";
import { type Resource, addPermission, isLockedRead, removePermission, sameSet } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { createRole, deleteRole, updateRole } from "./actions";

export type RoleData = {
  id: string;
  guild_kind: string;
  name: string;
  tier: number;
  position: number;
  permissions: string[];
  managed: boolean;
  system_key?: string;
};

type Group = { area: string; resources: Resource[] };

const TIER_LABELS: Record<number, string> = { 3: "Gold", 2: "Silver", 1: "Bronze" };
const tierLabel = (tier: number) => TIER_LABELS[tier] ?? `Tier ${tier}`;
const grants = (count: number) => `${count} grant${count === 1 ? "" : "s"}`;
const card = "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-panel border border-line bg-surface";

/** The college's roles beside what the chosen one allows. */
export function RoleList({ roles, groups, canManage }: { roles: RoleData[]; groups: Group[]; canManage: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const role = roles.find((entry) => entry.id === selected) ?? roles[0]!;

  return (
    <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[18rem_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
      <nav aria-label="Roles" className={card}>
        <ul className="max-h-80 min-h-0 flex-1 space-y-1 overflow-y-auto p-2 xl:max-h-none">
          {roles.map((entry) => {
            const current = entry.id === role.id;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => setSelected(entry.id)}
                  aria-current={current ? "true" : undefined}
                  className={cn("w-full rounded-[8px] border px-3 py-2.5 text-left transition-colors", current ? "border-neon/40 bg-neon/10" : "border-transparent hover:bg-hover")}
                >
                  <span className={cn("block truncate text-[14px] text-ink", current ? "font-semibold" : "font-medium")}>{entry.name}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-ink-subtle">
                    {tierLabel(entry.tier)}
                    {entry.managed ? " · System" : ""} · {grants(entry.permissions.length)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Keyed, so an edit begun on one role is never carried to another. */}
      <RoleDetail key={role.id} role={role} groups={groups} canManage={canManage} />
    </div>
  );
}

function PermissionGrid({ groups, held, onChange }: { groups: Group[]; held: Set<string>; onChange?: (next: Set<string>) => void }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggle = (area: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(area)) next.add(area);
      return next;
    });

  return (
    <div className="space-y-2">
      {groups.map((group) => {
        const open = !collapsed.has(group.area);
        const count = group.resources.reduce((sum, resource) => sum + resource.verbs.filter((verb) => held.has(`${resource.id}.${verb}`)).length, 0);
        return (
          <div key={group.area} className="overflow-hidden rounded-[8px] border border-line">
            <button type="button" aria-expanded={open} onClick={() => toggle(group.area)} className="flex w-full items-center gap-2 bg-hover/40 px-4 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-hover">
              {open ? <CaretDown aria-hidden className="size-3.5 text-ink-subtle" /> : <CaretRight aria-hidden className="size-3.5 text-ink-subtle" />}
              {group.area}
              <span className="ml-auto text-[12px] font-normal tabular-nums text-ink-subtle">{count} granted</span>
            </button>
            {open && (
              <table className="w-full table-fixed border-t border-line text-[13px]">
                <thead>
                  <tr className="text-[11.5px] text-ink-subtle">
                    <th scope="col" className="px-4 pb-1 pt-2 text-left font-medium">
                      <span className="sr-only">Permission</span>
                    </th>
                    {["See", "Change", "Delete"].map((label) => (
                      <th key={label} scope="col" className="w-16 pb-1 pt-2 text-center font-medium last:w-20 last:pr-4">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {group.resources.map((resource) => (
                    <PermissionRow key={resource.id} resource={resource} held={held} onChange={onChange} />
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** One resource's three verbs: checkboxes when it can be changed, marks when it cannot. */
function PermissionRow({ resource, held, onChange }: { resource: Resource; held: Set<string>; onChange?: (next: Set<string>) => void }) {
  return (
    <tr className="border-t border-line/60">
      <th scope="row" className="truncate px-4 py-2 text-left font-normal text-ink" title={resource.label}>
        {resource.label}
      </th>
      {(["read", "write", "delete"] as const).map((verb) => {
        const key = `${resource.id}.${verb}`;
        const checked = held.has(key);
        return (
          <td key={verb} className="relative py-2 text-center align-middle last:pr-4">
            {!resource.verbs.includes(verb) ? null : onChange ? (
              <span className="inline-flex">
                <Checkbox aria-label={`${verb} ${resource.label}`} checked={checked} disabled={isLockedRead(key, held)} onCheckedChange={() => onChange(checked ? removePermission(held, key) : addPermission(held, key))} />
              </span>
            ) : (
              <span className={cn("inline-block size-2.5 rounded-full", checked ? "bg-neon" : "bg-hover")}>
                <span className="sr-only">{checked ? "Allowed" : "Not allowed"}</span>
              </span>
            )}
          </td>
        );
      })}
    </tr>
  );
}

/** The chosen permissions, as the fields the role actions read. */
function HeldFields({ held }: { held: Set<string> }) {
  return [...held].map((permission) => <input key={permission} type="hidden" name="permission" value={permission} />);
}

function RoleDetail({ role, groups, canManage }: { role: RoleData; groups: Group[]; canManage: boolean }) {
  const [editing, setEditing] = useState(false);
  const [permissions, setPermissions] = useState(() => new Set(role.permissions));
  const [name, setName] = useState(role.name);
  const [updated, saveAction] = useActionState(updateRole, initialActionState);
  const editable = canManage && !role.managed;
  const dirty = name !== role.name || !sameSet(permissions, new Set(role.permissions));
  const stop = () => {
    setEditing(false);
    setName(role.name);
    setPermissions(new Set(role.permissions));
  };

  return (
    <section aria-label={role.name} className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">{role.name}</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            {tierLabel(role.tier)} · {grants(role.permissions.length)}
            {role.managed ? " · A system role, which cannot be changed." : ""}
          </p>
        </div>
        {editable && (
          <div className="flex flex-wrap items-center gap-2">
            <ConfirmDelete
              label="Delete role"
              title={`Delete ${role.name}?`}
              description="Whoever holds it loses what it allows. This cannot be undone."
              askReason={false}
              onConfirm={async () => {
                const form = new FormData();
                form.set("role_id", role.id);
                return deleteRole(initialActionState, form);
              }}
            />
            <Button type="button" size="sm" variant="secondary" onClick={editing ? stop : () => setEditing(true)}>
              {editing ? "Stop editing" : "Edit"}
            </Button>
          </div>
        )}
      </div>

      {editing && editable ? (
        <form action={saveAction} className="flex min-h-0 flex-1 flex-col">
          <input type="hidden" name="role_id" value={role.id} />
          <input type="hidden" name="position" value={role.position} />
          <HeldFields held={permissions} />
          <div className="relative min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
            <Field label="Name" htmlFor="role-name" className="max-w-sm">
              <TextInput id="role-name" name="name" required value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <p className="text-[12.5px] text-ink-muted">Giving Change or Delete also gives See.</p>
            <PermissionGrid groups={groups} held={permissions} onChange={setPermissions} />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-hover/40 px-6 py-3.5">
            <FormMessage state={updated} />
            <Button type="submit" size="sm" disabled={!dirty}>
              Save changes
            </Button>
          </div>
        </form>
      ) : (
        /* Positioned, so the screen-reader labels stay inside this scrolling area instead of stretching the page. */
        <div className="relative min-h-0 flex-1 overflow-y-auto p-6">
          <PermissionGrid groups={groups} held={new Set(role.permissions)} />
        </div>
      )}
    </section>
  );
}

/** "New role" and its modal. */
export function NewRole({ groups }: { groups: Group[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus />
          New role
        </Button>
      </DialogTrigger>
      <DialogContent title="New role" description="Name it, pick a tier, then tick what it should allow." className="w-[min(calc(100vw-32px),680px)]">
        <div className="min-h-0 overflow-y-auto p-6 pt-4">
          <NewRoleForm groups={groups} onDone={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Mounted only while the modal is open, so each opening starts empty.
function NewRoleForm({ groups, onDone }: { groups: Group[]; onDone: () => void }) {
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  return (
    <ActionForm action={createRole} submitLabel="Create role" onSuccess={onDone} {...modalForm}>
      <input type="hidden" name="position" value="0" />
      <HeldFields held={permissions} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor="new-role-name">
          <TextInput id="new-role-name" name="name" required placeholder="Exam coordinator" />
        </Field>
        <Field label="Tier" htmlFor="new-role-tier">
          <Select id="new-role-tier" name="tier" defaultValue="2">
            <option value="3">Gold (spans colleges)</option>
            <option value="2">Silver (one college)</option>
            <option value="1">Bronze (batch or person)</option>
          </Select>
        </Field>
      </div>
      {/* The long list scrolls by itself, so the buttons and any error stay in view. */}
      <div className="relative max-h-[40dvh] overflow-y-auto">
        <PermissionGrid groups={groups} held={permissions} onChange={setPermissions} />
      </div>
    </ActionForm>
  );
}
