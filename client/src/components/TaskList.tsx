import { useState, type FormEvent } from "react";
import { formatDay, todayIso } from "../lib/format";
import { useCreateTask, useDeleteTask, useUpdateTask } from "../lib/goals";
import type { Goal, Task } from "../lib/types";

export function TaskRow({ task, showGoal = false }: { task: Task; showGoal?: boolean }) {
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const done = task.status === "done";
  const overdue = !done && task.dueDate < todayIso();

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <input
        type="checkbox"
        checked={done}
        onChange={() => update.mutate({ id: task.id, status: done ? "todo" : "done" })}
        className="h-5 w-5 shrink-0 accent-slate-900"
        aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
      />
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${done ? "text-slate-400 line-through" : "font-medium"}`}>{task.title}</p>
        <p className={`text-xs ${overdue ? "font-medium text-red-600" : "text-slate-500"}`}>
          {overdue ? "Overdue · " : ""}
          {formatDay(task.dueDate)}
          {showGoal && task.goal ? ` · ${task.goal.code} ${task.goal.title}` : ""}
        </p>
      </div>
      <button
        onClick={() => remove.mutate(task.id)}
        className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
        aria-label={`Delete ${task.title}`}
      >
        ✕
      </button>
    </li>
  );
}

/** One-line add: title, due date and (when no goal is fixed) which goal. */
export function QuickAddTask({ goalId, goals }: { goalId?: string; goals?: Pick<Goal, "id" | "code" | "title">[] }) {
  const create = useCreateTask();
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(todayIso());
  const [pickedGoal, setPickedGoal] = useState(goalId ?? goals?.[0]?.id ?? "");

  function submit(e: FormEvent) {
    e.preventDefault();
    const target = goalId ?? pickedGoal;
    if (!title.trim() || !target) return;
    create.mutate({ goalId: target, title: title.trim(), dueDate }, { onSuccess: () => setTitle("") });
  }

  return (
    <form onSubmit={submit} className="space-y-2 px-4 py-3">
      <div className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task"
          aria-label="New task"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-slate-900"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Due date"
          className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm outline-none focus:border-slate-900"
        />
      </div>
      {!goalId && goals && (
        <select
          value={pickedGoal}
          onChange={(e) => setPickedGoal(e.target.value)}
          aria-label="Goal"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
        >
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.code} {g.title}
            </option>
          ))}
        </select>
      )}
      <button
        type="submit"
        disabled={!title.trim() || create.isPending}
        className="min-h-10 w-full rounded-lg bg-slate-900 text-sm font-semibold text-white disabled:opacity-40"
      >
        {create.isPending ? "Adding…" : "Add task"}
      </button>
      {create.error && <p className="text-sm text-red-600">{create.error.message}</p>}
    </form>
  );
}
