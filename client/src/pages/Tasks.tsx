import { useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { QuickAddTask, TaskRow } from "../components/TaskList";
import { todayIso } from "../lib/format";
import { useGoals, useTasks } from "../lib/goals";
import type { Task } from "../lib/types";

/** All tasks grouped by goal, goals with overdue work first. */
export default function Tasks() {
  const { data: tasks, isLoading } = useTasks();
  const { data: goals } = useGoals();
  const [showDone, setShowDone] = useState(false);
  const today = todayIso();

  const openGoals = (goals ?? []).filter((g) => g.status === "active" || g.status === "parked");
  const visible = (tasks ?? []).filter((t) => showDone || t.status !== "done");
  const groups = new Map<string, Task[]>();
  for (const t of visible) groups.set(t.goalId, [...(groups.get(t.goalId) ?? []), t]);
  const overdueCount = (list: Task[]) => list.filter((t) => t.status !== "done" && t.dueDate < today).length;
  const ordered = [...groups.entries()].sort(
    ([, a], [, b]) => overdueCount(b) - overdueCount(a) || (a[0]?.dueDate ?? "").localeCompare(b[0]?.dueDate ?? ""),
  );

  return (
    <Layout>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="h-4 w-4 accent-slate-900" />
          Show done
        </label>
      </div>

      {openGoals.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <QuickAddTask goals={openGoals} />
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          Tasks belong to goals. <Link to="/goals/new" className="font-medium text-slate-900 underline">Add a goal</Link> first.
        </p>
      )}

      {isLoading && <div className="h-24 animate-pulse rounded-xl bg-slate-200" />}
      {!isLoading && ordered.length === 0 && openGoals.length > 0 && (
        <p className="text-center text-sm text-slate-500">No open tasks. Nice.</p>
      )}

      {ordered.map(([goalId, list]) => {
        const g = list[0].goal;
        const overdue = overdueCount(list);
        return (
          <section key={goalId}>
            <h2 className="flex items-baseline justify-between text-sm font-semibold text-slate-700">
              <Link to={`/goals/${goalId}`} className="hover:underline">
                <span className="text-slate-400">{g?.code}</span> {g?.title}
              </Link>
              {overdue > 0 && <span className="text-xs font-medium text-red-600">{overdue} overdue</span>}
            </h2>
            <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {list.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </ul>
          </section>
        );
      })}
    </Layout>
  );
}
