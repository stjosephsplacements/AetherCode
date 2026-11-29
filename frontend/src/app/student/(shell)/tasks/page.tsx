import { Check, Circle, Trash } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Field, TextInput } from "@/components/staff/form";
import { EmptyState, LoadError, PageHeader } from "@/components/staff/page-header";
import { Pager } from "@/components/staff/pager";
import { Panel } from "@/components/ui/card";
import type { PersonalTask } from "@/lib/api-types";
import { paginate } from "@/lib/paginate";
import { communityList } from "@/lib/server/community";
import { requireViewer } from "@/lib/server/session";
import { cn, formatDateTime, isOverdue } from "@/lib/utils";
import { addTask, deleteTask, toggleTask } from "../../community/actions";

export const metadata: Metadata = { title: "My tasks" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const viewer = await requireViewer();
  if (!viewer.tenantId) redirect("/student");
  let tasks;
  try {
    tasks = await communityList<PersonalTask>(viewer.tenantId, "tasks");
  } catch (error) {
    return (
      <>
        <PageHeader title="My tasks" />
        <LoadError error={error} />
      </>
    );
  }
  const paged = paginate(tasks, (await searchParams).page);
  return (
    <div className="animate-enter">
      <PageHeader title={"My tasks"} description={"Your own to-do list: mock tests, applications, revision. Only you can see it."} />
      <Panel className="!rounded-panel p-6 !shadow-none">
        <ActionForm action={addTask} submitLabel="Add task">
          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <Field label="Task" htmlFor="task-title">
              <TextInput id="task-title" name="title" maxLength={200} required />
            </Field>
            <Field label="Due (optional)" htmlFor="task-due">
              <TextInput id="task-due" name="due_date" type="date" />
            </Field>
          </div>
        </ActionForm>
      </Panel>
      <div className="mt-3">
        {tasks.length === 0 ? (
          <EmptyState>Nothing to do. Add something above.</EmptyState>
        ) : (
          <ul className="overflow-hidden rounded-panel border border-line bg-surface">
            {paged.rows.map((task, index) => {
              const late = isOverdue(task.due_at, task.done);
              return (
                <li key={task.id} className={cn("flex items-center gap-3 px-6 py-3", index > 0 && "border-t border-line")}>
                  <form action={toggleTask}>
                    <input type="hidden" name="id" value={task.id} />
                    <input type="hidden" name="done" value={String(!task.done)} />
                    <button type="submit" aria-label={task.done ? "Mark as not done" : "Mark as done"} className="text-ink-muted hover:text-ink">
                      {task.done ? <Check className="size-5 text-success" /> : <Circle className="size-5" />}
                    </button>
                  </form>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-[15px]", task.done ? "text-ink-subtle line-through" : "text-ink")}>{task.title}</p>
                    {task.due_at && <p className={cn("text-[12px]", late ? "text-danger" : "text-ink-muted")}>{late ? "Overdue, " : "Due "}{formatDateTime(task.due_at)}</p>}
                  </div>
                  <form action={deleteTask}>
                    <input type="hidden" name="id" value={task.id} />
                    <button type="submit" aria-label="Delete task" className="text-ink-subtle hover:text-danger">
                      <Trash className="size-4" />
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
        <Pager meta={paged} noun="tasks" />
      </div>
    </div>
  );
}
