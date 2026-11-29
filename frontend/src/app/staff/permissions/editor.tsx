"use client";

import { CircleNotch, Lock, MagnifyingGlass, X } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormMessage, type ActionState } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import { type Resource, type Verb, addPermission, isLockedRead, removePermission, resourceLabel, sameSet, withImplied } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type Group = { area: string; resources: Resource[] };

const VERB_LABEL: Record<Verb, string> = { read: "See", write: "Change", delete: "Delete" };

/**
 * Drag a permission from the pool into the person's box, or click it. Dropping
 * Change or Delete brings the See it depends on along (ADR-0055).
 */
export function PermissionEditor({
  groups,
  initial,
  canGrantPlatformOnly,
  onSave,
}: {
  groups: Group[];
  initial: string[];
  canGrantPlatformOnly: boolean;
  onSave: (permissions: string[]) => Promise<ActionState>;
}) {
  const router = useRouter();
  const start = withImplied(initial);
  const [held, setHeld] = useState<Set<string>>(start);
  const [query, setQuery] = useState("");
  const [over, setOver] = useState(false);
  const [state, setState] = useState<ActionState>({ error: null });
  const [pending, startTransition] = useTransition();
  const needle = query.trim().toLowerCase();
  const dirty = !sameSet(held, start);
  const labelOf = new Map(groups.flatMap((group) => group.resources.map((resource) => [resource.id, resource] as const)));

  function add(permission: string) {
    const resource = labelOf.get(permission.slice(0, permission.lastIndexOf(".")));
    if (!resource || (resource.platformOnly && !canGrantPlatformOnly)) return;
    setHeld((current) => addPermission(current, permission));
    setState({ error: null });
  }
  function remove(permission: string) {
    setHeld((current) => removePermission(current, permission));
    setState({ error: null });
  }
  function save() {
    startTransition(async () => {
      const result = await onSave([...held]);
      setState(result);
      if (!result.error) router.refresh();
    });
  }

  const grantedByResource = [...labelOf.values()]
    .map((resource) => ({ resource, verbs: resource.verbs.filter((verb) => held.has(`${resource.id}.${verb}`)) }))
    .filter((entry) => entry.verbs.length > 0);

  return (
    <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
      <section aria-label="Everything that can be granted" className="flex min-h-0 flex-col rounded-panel border border-line bg-surface p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">All permissions</h3>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">Click a permission, or drag it across.</p>
          </div>
        </div>
        <div className="relative mb-3">
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a permission"
            aria-label="Find a permission"
            className="h-9 w-full rounded-[8px] border border-line bg-canvas pl-9 pr-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle focus:border-ink-subtle focus:ring-2 focus:ring-ink/15"
          />
        </div>
        <div className="max-h-[60vh] min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5 xl:max-h-none">
          {groups.map((group) => {
            const shown = group.resources.filter((resource) => !needle || resource.label.toLowerCase().includes(needle) || group.area.toLowerCase().includes(needle));
            if (shown.length === 0) return null;
            return (
              <div key={group.area}>
                <h4 className="mb-1.5 text-[12.5px] text-ink-muted">{group.area}</h4>
                <ul className="divide-y divide-line overflow-hidden rounded-control border border-line">
                  {shown.map((resource) => {
                    const locked = resource.platformOnly && !canGrantPlatformOnly;
                    return (
                      <li key={resource.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <span className="flex items-center gap-2 text-[13.5px] text-ink">
                          {resource.label}
                          {locked && <Lock aria-label="Root administrators only" className="size-3.5 text-ink-subtle" />}
                        </span>
                        <span className="flex gap-1.5">
                          {resource.verbs.map((verb) => {
                            const permission = `${resource.id}.${verb}`;
                            const on = held.has(permission);
                            return (
                              <button
                                key={verb}
                                type="button"
                                draggable={!locked && !on}
                                disabled={locked || on}
                                onDragStart={(event) => event.dataTransfer.setData("text/plain", permission)}
                                onClick={() => add(permission)}
                                aria-label={`${VERB_LABEL[verb]} ${resource.label.toLowerCase()}`}
                                className={cn(
                                  "inline-flex h-7 cursor-grab items-center rounded-[8px] border px-2.5 text-[12.5px] transition-colors active:cursor-grabbing",
                                  on ? "cursor-default border-neon/40 bg-neon/10 text-neon-text" : "border-line-strong text-ink hover:border-ink-subtle hover:bg-hover",
                                  locked && "cursor-not-allowed opacity-45",
                                )}
                              >
                                {VERB_LABEL[verb]}
                              </button>
                            );
                          })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="Permissions this person holds" className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-surface p-5 pb-0">
        <div className="mb-3">
          <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">Extra grants</h3>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">On top of the role. Drop here or click a verb on the left.</p>
        </div>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            add(event.dataTransfer.getData("text/plain"));
          }}
          className={cn(
            "min-h-56 flex-1 overflow-y-auto rounded-control border border-dashed p-3 transition-colors xl:min-h-0",
            over ? "border-neon bg-neon/10" : "border-line-strong",
          )}
        >
          {grantedByResource.length === 0 ? (
            <p className="flex h-full items-center justify-center px-4 py-12 text-center text-sm text-ink-muted">
              Drag permissions here. Whatever the person&apos;s role already allows stays; these are on top.
            </p>
          ) : (
            <ul className="space-y-2">
              {grantedByResource.map(({ resource, verbs }) => (
                <li key={resource.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-hover/40 px-3 py-2.5">
                  <span className="text-[13.5px] font-medium text-ink">{resource.label || resourceLabel(resource.id)}</span>
                  <span className="flex gap-1.5">
                    {verbs.map((verb) => {
                      const permission = `${resource.id}.${verb}`;
                      const locked = isLockedRead(permission, held);
                      return (
                        <span key={verb} className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-neon/40 bg-neon/10 pl-2.5 pr-1 text-[12.5px] text-neon-text">
                          {VERB_LABEL[verb]}
                          {locked ? (
                            <Lock aria-label="Needed by the permissions above" className="mr-1.5 size-3" />
                          ) : (
                            <button type="button" onClick={() => remove(permission)} aria-label={`Remove ${VERB_LABEL[verb].toLowerCase()} ${resource.label.toLowerCase()}`} className="grid size-5 place-items-center rounded-[6px] hover:bg-neon/20">
                              <X className="size-3" />
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="-mx-5 mt-4 space-y-3 border-t border-line bg-hover/40 px-5 py-4">
          <FormMessage state={state} />
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="secondary" className="!rounded-[8px]" disabled={!dirty || pending} onClick={() => setHeld(withImplied(initial))}>
              Undo
            </Button>
            <Button type="button" className="!rounded-[8px] bg-ink text-canvas hover:bg-ink hover:opacity-85" disabled={!dirty || pending} onClick={save}>
              {pending && <CircleNotch className="animate-spin" />}
              Save permissions
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
