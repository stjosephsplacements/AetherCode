"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ItemSubmission, Page } from "@/lib/api-types";
import { api } from "@/lib/client/api";
import { useRealtime } from "@/lib/client/realtime";
import { pollDelay } from "@/lib/poll";

const PENDING = new Set(["queued", "dispatched"]);
const AFTER_HINT_MS = 1500;

export type SubmissionsByItem = Record<string, ItemSubmission[]>;

/** The submissions of each listed question; a question that fails to load is left out. */
async function fetchSubmissions(attemptPath: string, ids: string[]): Promise<SubmissionsByItem> {
  const pages = await Promise.all(
    ids.map((id) =>
      api<Page<ItemSubmission>>(`${attemptPath}/items/${id}/submissions`)
        .then((page) => [id, page.items] as const)
        .catch(() => null),
    ),
  );
  return Object.fromEntries(pages.filter((entry) => entry !== null));
}

/**
 * Every question's per-question submissions, newest first, refreshed while
 * any is still being judged. Refreshes immediately on a WebSocket grading hint;
 * otherwise polls, quickly at first and less often as the wait grows (see pollDelay).
 */
export function useSubmissions(attemptPath: string, itemIds: string[]) {
  const [byItem, setByItem] = useState<SubmissionsByItem>({});
  const { subscribe } = useRealtime();
  const triggerRef = useRef<(() => void) | null>(null);
  // How many checks the current set of pending submissions has had; a new submission starts fast again.
  const checks = useRef({ of: "", count: 0 });

  const refresh = useCallback(
    (only?: string[]) =>
      fetchSubmissions(attemptPath, only ?? itemIds).then((fetched) => setByItem((previous) => ({ ...previous, ...fetched }))),
    [attemptPath, itemIds],
  );

  // Subscribe to grading hints and fire an immediate refresh when one arrives.
  useEffect(() => {
    const stop = subscribe((message) => {
      if (message.topic !== "grading") return;
      triggerRef.current?.();
    });
    return stop;
  }, [subscribe]);

  // Load once, then poll only the questions with a pending verdict.
  // WebSocket hints call triggerRef to skip the delay.
  useEffect(() => {
    let stopped = false;
    const pending = Object.entries(byItem)
      .filter(([, items]) => items.some((item) => PENDING.has(item.lifecycle_state)))
      .map(([id]) => id);
    const firstLoad = Object.keys(byItem).length === 0;
    const ids = firstLoad ? itemIds : pending;
    const waiting = Object.values(byItem)
      .flat()
      .filter((item) => PENDING.has(item.lifecycle_state))
      .map((item) => item.id)
      .join();
    if (waiting !== checks.current.of) checks.current = { of: waiting, count: 0 };
    if (ids.length === 0) { triggerRef.current = null; return; }

    const run = () => {
      void fetchSubmissions(attemptPath, ids).then((fetched) => {
        if (!stopped) setByItem((previous) => ({ ...previous, ...fetched }));
      });
    };
    let timer = setTimeout(run, firstLoad ? 0 : pollDelay(checks.current.count++));
    // A grading hint checks now and moves the pending check back, so the two do not overlap and a fetch that never
    // answers is still followed by another.
    triggerRef.current = () => {
      clearTimeout(timer);
      timer = setTimeout(run, AFTER_HINT_MS);
      run();
    };
    return () => {
      stopped = true;
      clearTimeout(timer);
      triggerRef.current = null;
    };
  }, [byItem, attemptPath, itemIds]);

  return { byItem, refresh };
}

/** The best completed score of a question's submissions, if any. */
export function bestScore(items: ItemSubmission[] | undefined): number | null {
  const scores = (items ?? []).filter((item) => item.score !== null).map((item) => Number(item.score));
  return scores.length ? Math.max(...scores) : null;
}

export function isJudging(items: ItemSubmission[] | undefined): boolean {
  return (items ?? []).some((item) => PENDING.has(item.lifecycle_state));
}
