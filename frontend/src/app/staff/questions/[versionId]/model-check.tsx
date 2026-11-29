"use client";

import { CaretRight, CheckCircle, CircleNotch, Play, Warning, WarningCircle } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { CodeEditor } from "@/components/exam/code-editor";
import { useEditorSettings } from "@/components/exam/editor-settings";
import { EditorSettingsMenu } from "@/components/exam/editor-settings-menu";
import { Button } from "@/components/ui/button";
import type { ModelCheck } from "@/lib/api-types";
import { useStoredText, useStoredTexts } from "@/lib/client/use-stored-text";
import { type Language, editorModeOf, nameOf } from "@/lib/languages";
import { type CheckStatus, type LanguageStatus, checkStatus, firstProblem, isWritten, languageStatus, newestFirst, passedCount, solutionKey, solutionStarter, verdictLabel } from "@/lib/model-checks";
import { cn, formatTime } from "@/lib/utils";
import { runModelChecks } from "../actions";

/** Question Bank allows this many checks of one draft to be waiting at once. */
const AT_ONCE = 3;

/**
 * Languages still to be sent, and the check each sent one had before, so the next batch waits for those to land.
 * Kept outside the component: a failed page refresh (a rate limit, say) replaces the panel and must not drop them.
 */
const queues = new Map<string, { waiting: string[]; sent: [string, string | undefined][] }>();

const STATE: Record<LanguageStatus, { label: string; dot: string }> = {
  none: { label: "Not run", dot: "bg-ink-subtle/40" },
  running: { label: "Running", dot: "animate-pulse bg-brand" },
  passed: { label: "Passes", dot: "bg-success" },
  failed: { label: "Fails", dot: "bg-danger" },
  stale: { label: "Tests changed", dot: "bg-warning" },
  unrunnable: { label: "Could not run", dot: "bg-warning" },
};

const BANNER: Record<CheckStatus, { tone: string; title: (checks: ModelCheck[], tests: number) => string; body: string }> = {
  idle: { tone: "border-line bg-surface", title: (_c, tests) => `Not checked yet. ${tests} tests are waiting.`, body: "Hidden tests are included." },
  running: { tone: "border-brand/40 bg-brand-soft", title: () => "Checking against every test", body: "This usually takes a few seconds." },
  verified: { tone: "border-success/40 bg-success-soft", title: () => "Verified. Every test passes.", body: "You can publish this question. If you replace the tests, you will need to verify again." },
  failing: { tone: "border-danger/40 bg-danger-soft", title: (checks) => `${passedCount(newestFirst(checks)[0]!)} of ${newestFirst(checks)[0]!.units.length} tests pass`, body: "A model solution has to pass all of them. Fix the solution, or the test if its expected output is wrong." },
  stale: { tone: "border-warning/40 bg-warning-soft", title: () => "The tests changed since the last check", body: "Run your solution again against the tests as they are now." },
  unrunnable: { tone: "border-warning/40 bg-warning-soft", title: () => "The check could not run", body: "Judge did not take the job. Try again in a moment; if it keeps happening, check System status." },
};

const ICON: Record<CheckStatus, React.ReactNode> = {
  idle: <WarningCircle className="size-5 text-ink-subtle" />,
  running: <CircleNotch className="size-5 animate-spin text-brand" />,
  verified: <CheckCircle className="size-5 text-success" />,
  failing: <WarningCircle className="size-5 text-danger" />,
  stale: <Warning className="size-5 text-warning" />,
  unrunnable: <Warning className="size-5 text-warning" />,
};

const UNIT_TONE: Record<string, string> = {
  accepted: "border-success/30 bg-success-soft text-success",
  wrong_answer: "border-danger/30 bg-danger-soft text-danger",
  runtime_error: "border-danger/30 bg-danger-soft text-danger",
  compile_error: "border-danger/30 bg-danger-soft text-danger",
  time_limit_exceeded: "border-warning/30 bg-warning-soft text-warning",
  memory_limit_exceeded: "border-warning/30 bg-warning-soft text-warning",
};

/**
 * Where a coding draft is proven correct: a model solution per language, each run against every test, hidden ones
 * included, one at a time or all together. Results arrive as the checks finish. The server publishes once a check
 * passes on the current tests, in any language (ADR-0047).
 */
export function ModelCheckPanel({ versionId, languages, supported, checks, tests }: { versionId: string; languages: Language[]; supported: string[]; checks: ModelCheck[]; tests: number }) {
  const router = useRouter();
  const settings = useEditorSettings();
  const stored = useStoredTexts(supported.map((key) => solutionKey(versionId, key)));
  const written = supported.filter((key, index) => isWritten(stored[index], editorModeOf(languages, key)));
  const [language, setLanguage] = useState(supported[0] ?? "");
  const mode = editorModeOf(languages, language);
  const [source, setSource] = useStoredText(solutionKey(versionId, language), solutionStarter(mode));
  const [error, setError] = useState<string | null>(null);
  const [starting, startRun] = useTransition();
  const [earlier, setEarlier] = useState(false);
  const [waiting, setQueue] = useState<string[]>(() => queues.get(versionId)?.waiting ?? []);

  const sorted = newestFirst(checks);
  const latestOf = (key: string) => sorted.find((check) => check.language === key);
  const queued = checks.filter((check) => check.lifecycle_state === "queued").length;
  const status = checkStatus(checks);
  const running = status === "running";
  const own = languageStatus(checks, language);
  const latest = latestOf(language);
  const failing = written.filter((key) => languageStatus(checks, key) === "failed");

  function setWaiting(keys: string[], sent = queues.get(versionId)?.sent ?? []) {
    queues.set(versionId, { waiting: keys, sent });
    setQueue(keys);
  }

  function send(keys: string[]) {
    const batch = keys.slice(0, AT_ONCE);
    setWaiting(keys.slice(batch.length), batch.map((key) => [key, latestOf(key)?.id]));
    setError(null);
    startRun(async () => {
      const result = await runModelChecks(
        versionId,
        batch.map((key) => ({ language: key, source: key === language ? source : (stored[supported.indexOf(key)] ?? "") })),
      );
      if (result.error) {
        setWaiting([]);
        setError(result.error);
      }
    });
  }

  // No live message announces a finished check, so ask again while one is waiting.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 3000);
    return () => clearInterval(timer);
  }, [running, router]);

  const next = useEffectEvent(() => send(waiting));
  const landed = () => (queues.get(versionId)?.sent ?? []).every(([key, before]) => latestOf(key)?.id !== before);
  const ready = waiting.length > 0 && !starting && queued === 0;
  useEffect(() => {
    if (!ready || !landed()) return;
    const timer = setTimeout(next, 0);
    return () => clearTimeout(timer);
    // `checks` is what changes when a batch lands; `landed` reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, checks]);

  const busy = starting || running || waiting.length > 0;
  const canRun = !busy && isWritten(source, mode);

  function run() {
    if (canRun) send([language]);
  }

  const banner = status === "verified" && failing.length > 0 ? { ...BANNER.stale, title: () => `Verified, but ${failing.map((key) => nameOf(languages, key)).join(", ")} fails`, body: "One passing solution is enough to publish. Check the failing one: a test or that solution is wrong." } : BANNER[status];
  const showUnits = latest && latest.units.length > 0 && own !== "running";
  const problem = latest && latest.lifecycle_state === "completed" && latest.verdict !== "accepted" ? firstProblem(latest) : null;

  return (
    <div className="space-y-4">
      <div role="status" className={cn("flex items-start gap-3 rounded-[10px] border px-4 py-3", banner.tone)}>
        <span className="mt-0.5 shrink-0">{ICON[status]}</span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{banner.title(checks, tests)}</p>
          <p className="mt-0.5 text-[13px] text-ink-muted">{problem ?? banner.body}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
        <div role="tablist" aria-label="Language" className="flex flex-wrap gap-1.5 border-b border-line p-3">
          {supported.map((key) => {
            const state = languageStatus(checks, key);
            const label = waiting.includes(key) ? "Waiting" : state === "none" && written.includes(key) ? "Written" : STATE[state].label;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={language === key}
                onClick={() => setLanguage(key)}
                className={cn("flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[13px] transition-colors", language === key ? "border-neon/40 bg-neon/10 text-ink" : "border-line text-ink-muted hover:bg-hover hover:text-ink")}
              >
                <span aria-hidden className={cn("size-1.5 rounded-pill", STATE[state].dot)} />
                <span className="font-medium">{nameOf(languages, key)}</span>
                <span className="text-[11.5px] text-ink-subtle">{label}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
          <span className="hidden text-[12px] text-ink-subtle sm:inline">Ctrl or Cmd + Enter checks this one</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <EditorSettingsMenu />
            {written.length > 1 && (
              <Button type="button" variant="secondary" size="sm" onClick={run} disabled={!canRun}>
                <Play />
                Only {nameOf(languages, language)}
              </Button>
            )}
            <Button type="button" size="sm" onClick={() => send(written)} disabled={busy || written.length === 0}>
              {busy ? <CircleNotch className="animate-spin" /> : <Play />}
              {written.length > 1 ? `Check all ${written.length} solutions` : "Check solution"}
            </Button>
          </div>
        </div>
        <div className="h-[24rem]">
          <CodeEditor path={`${versionId}-${language}`} language={mode} value={source} onChange={setSource} settings={settings} onRun={run} onSubmit={run} />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-[8px] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {showUnits && latest && (
        <div className="space-y-2">
          <p className="flex items-center gap-3 text-[13px] text-ink-muted">
            <span className="font-mono text-ink">{nameOf(languages, latest.language)}</span>
            <span className="font-mono tabular-nums">{formatTime(latest.requested_at)}</span>
            {latest.current === false && <span className="text-warning">on the previous tests</span>}
          </p>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {latest.units.map((unit) => (
              <li key={unit.unit_number} className={cn("rounded-[8px] border px-3 py-2", UNIT_TONE[unit.verdict] ?? "border-line bg-hover text-ink-muted")}>
                <p className="text-[11.5px] opacity-80">Test {unit.unit_number + 1}</p>
                <p className="mt-0.5 flex items-baseline justify-between gap-2 text-[13px] font-medium">
                  <span className="truncate capitalize">{verdictLabel(unit.verdict)}</span>
                  {unit.time_ms !== undefined && <span className="font-mono text-[11px] font-normal tabular-nums opacity-80">{unit.time_ms} ms</span>}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {sorted.length > 1 && (
        <div>
          <button type="button" aria-expanded={earlier} onClick={() => setEarlier((open) => !open)} className="flex items-center gap-1.5 text-[13px] text-ink-muted transition-colors hover:text-ink">
            <CaretRight className={cn("size-4 transition-transform duration-200", earlier && "rotate-90")} />
            Earlier checks ({sorted.length - 1})
          </button>
          {earlier && (
            <ul className="mt-2 divide-y divide-line overflow-hidden rounded-[8px] border border-line bg-surface">
              {sorted.slice(1, 11).map((check) => (
                <li key={check.id} className="flex items-center gap-4 px-4 py-2 text-[13px]">
                  <span className="font-mono tabular-nums text-ink-muted">{formatTime(check.requested_at)}</span>
                  <span className="text-ink">{nameOf(languages, check.language)}</span>
                  <span className={cn("ml-auto font-mono tabular-nums", check.lifecycle_state === "failed" ? "text-warning" : passedCount(check) === check.units.length ? "text-success" : "text-danger")}>
                    {check.lifecycle_state === "failed" ? "could not run" : `${passedCount(check)} of ${check.units.length} pass`}
                  </span>
                  {check.current === false && <span className="text-[12px] text-ink-subtle">older tests</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
