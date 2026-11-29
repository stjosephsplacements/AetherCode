import { cn } from "@/lib/utils";

/*
 * Small, static renderings of real AetherCode screens for the landing page,
 * drawn with the theme tokens so they follow whatever theme scope they sit in.
 * Contents are illustrative examples, never real student data.
 */

function Screen({ title, status, children }: { title: string; status: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-surface border border-line bg-surface text-left text-ink shadow-[var(--shadow-overlay)]">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 text-[13px]">
        <p className="truncate font-medium">{title}</p>
        {status}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function Tag({ tone, children }: { tone: "success" | "danger" | "warning" | "brand" | "plain"; children: React.ReactNode }) {
  const tones = {
    success: "bg-success-soft text-success",
    danger: "bg-danger-soft text-danger",
    warning: "bg-warning-soft text-warning",
    brand: "bg-brand-soft text-brand",
    plain: "border border-line text-ink-muted",
  };
  return <span className={cn("whitespace-nowrap rounded-pill px-2.5 py-0.5 text-[12px] font-medium", tones[tone])}>{children}</span>;
}

/** Question authoring with its model check. */
export function QuestionScreen() {
  const tests = [
    { name: "Sample 1", kind: "Shown to students" },
    { name: "Sample 2", kind: "Shown to students" },
    { name: "Hidden 1 to 8", kind: "Never shown" },
  ];
  return (
    <Screen title="Second largest" status={<Tag tone="warning">Draft</Tag>}>
      <p className="text-[13.5px] leading-relaxed text-ink-muted">Read n, then n integers. Print the second largest distinct value.</p>
      <ul className="mt-4 divide-y divide-line rounded-control border border-line">
        {tests.map((test) => (
          <li key={test.name} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
            <span>{test.name}</span>
            <span className="ml-auto text-ink-subtle">{test.kind}</span>
            <span aria-hidden className="text-success">✓</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[13px] text-success">Model solution passes every test</p>
        <span className="rounded-control bg-brand px-3.5 py-1.5 text-[13px] font-medium text-brand-ink">Publish</span>
      </div>
    </Screen>
  );
}

/** The exam editor mid-attempt. */
export function EditorScreen() {
  const code: [string, string][][] = [
    [["text-accent", "def "], ["text-lavender", "second_largest"], ["", "(nums):"]],
    [["text-accent", "    return "], ["", "sorted(set(nums))[-"], ["text-coral", "2"], ["", "]"]],
    [],
    [["", "n = "], ["text-lavender", "int"], ["", "(input())"]],
    [["", "nums = list(map(int, input().split()))"]],
    [["text-lavender", "print"], ["", "(second_largest(nums))"]],
  ];
  return (
    <Screen title="Placement drive, round 1" status={<span className="font-mono text-[13px] tabular-nums text-ink-muted">42:17 left</span>}>
      <div className="flex items-center justify-between text-[12.5px]">
        <Tag tone="plain">Python 3</Tag>
        <span className="text-ink-subtle">✓ Saved</span>
      </div>
      <pre className="mt-3 overflow-x-auto rounded-control border border-line bg-canvas p-4 font-mono text-[12.5px] leading-[1.75]">
        {code.map((line, row) => (
          <span key={row} className="flex min-h-[1.75em]">
            <span className="w-7 shrink-0 select-none text-ink-subtle">{row + 1}</span>
            <span>
              {line.map(([tone, text], index) => (
                <span key={index} className={tone}>
                  {text}
                </span>
              ))}
            </span>
          </span>
        ))}
      </pre>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[13px] text-success">2 of 2 sample tests passed</p>
        <span className="flex gap-2 text-[13px] font-medium">
          <span className="rounded-control border border-line-strong px-3.5 py-1.5">Run</span>
          <span className="rounded-control bg-brand px-3.5 py-1.5 text-brand-ink">Submit</span>
        </span>
      </div>
    </Screen>
  );
}

/** Per-test verdicts for one submission. */
export function VerdictScreen() {
  const rows = [
    { test: "Test 1", time: "0.01 s", memory: "3.1 MB", ok: true },
    { test: "Test 2", time: "0.02 s", memory: "3.4 MB", ok: true },
    { test: "Test 3", time: "0.04 s", memory: "5.0 MB", ok: false },
    { test: "Test 4", time: "0.03 s", memory: "3.2 MB", ok: true },
  ];
  return (
    <Screen title="Submission 4, C++17" status={<Tag tone="plain">Sandbox, no network</Tag>}>
      <p className="text-[2rem] font-medium leading-none tracking-[-0.03em]">
        3 <span className="text-ink-subtle">of 4 tests passed</span>
      </p>
      <ul className="mt-5 divide-y divide-line rounded-control border border-line">
        {rows.map((row) => (
          <li key={row.test} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3.5 py-2.5 text-[13px] sm:grid-cols-[1fr_4rem_4.5rem_7rem]">
            <span className="whitespace-nowrap">{row.test}</span>
            <span className="tabular-nums text-ink-subtle">{row.time}</span>
            <span className="hidden tabular-nums text-ink-subtle sm:block">{row.memory}</span>
            <span className="justify-self-end">{row.ok ? <Tag tone="success">Accepted</Tag> : <Tag tone="danger">Wrong answer</Tag>}</span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

/** Released results with a score per question. */
export function ResultsScreen() {
  const rows = [
    { name: "Two sums", score: 10 },
    { name: "Second largest", score: 8 },
    { name: "Balanced braces", score: 5 },
  ];
  return (
    <Screen title="DSA mid-term results" status={<Tag tone="success">Released</Tag>}>
      <ul className="space-y-4">
        {rows.map((row) => (
          <li key={row.name} className="text-[13px]">
            <div className="flex justify-between">
              <span>{row.name}</span>
              <span className="tabular-nums text-ink-muted">{row.score}/10</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-hover">
              <div className="h-full rounded-pill bg-brand" style={{ width: `${row.score * 10}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
        <p className="text-[1.6rem] font-medium tracking-[-0.02em]">23/30</p>
        <span className="rounded-control border border-line-strong px-3.5 py-1.5 text-[13px] font-medium">Export CSV</span>
      </div>
    </Screen>
  );
}
