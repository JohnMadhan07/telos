import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import CheckinCalendar from "../components/CheckinCalendar";
import GoalCard from "../components/GoalCard";
import Layout from "../components/Layout";
import StatusChangeDialog from "../components/StatusChangeDialog";
import { QuickAddTask, TaskRow } from "../components/TaskList";
import { Button, ErrorNote } from "../components/ui";
import { formatDay, formatNumber, plural, STATUS_LABEL } from "../lib/format";
import { useGoal, useToggleCheckin, useUpdateGoal } from "../lib/goals";
import type { GoalDetail as Detail, GoalStatus } from "../lib/types";

const MOVES: Record<GoalStatus, { to: GoalStatus; label: string; variant: "primary" | "secondary" | "danger" }[]> = {
  parked: [
    { to: "active", label: "Activate", variant: "primary" },
    { to: "dropped", label: "Drop", variant: "danger" },
  ],
  active: [
    { to: "done", label: "Mark done", variant: "primary" },
    { to: "parked", label: "Park", variant: "secondary" },
    { to: "dropped", label: "Drop", variant: "danger" },
  ],
  done: [{ to: "parked", label: "Park again", variant: "secondary" }],
  dropped: [{ to: "parked", label: "Park again", variant: "secondary" }],
};

export default function GoalDetail() {
  const { id = "" } = useParams();
  const { data: goal, isLoading, error } = useGoal(id);
  const [moving, setMoving] = useState<GoalStatus | null>(null);
  const toggle = useToggleCheckin(id);

  if (isLoading) return <Layout><div className="h-64 animate-pulse rounded-2xl bg-slate-200" /></Layout>;
  if (error || !goal)
    return (
      <Layout>
        <p className="text-slate-600">That goal couldn't be found.</p>
        <Link to="/goals" className="font-medium underline">Back to goals</Link>
      </Layout>
    );

  const parkedHoursLeft = goal.hoursUntilActivatable ?? 0;

  return (
    <Layout>
      <div className="flex items-center justify-between">
        <Link to={`/goals?status=${goal.status}`} className="text-sm text-slate-500 hover:text-slate-900">
          ‹ {STATUS_LABEL[goal.status]} goals
        </Link>
        <Link to={`/goals/${goal.id}/edit`} className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
          Edit
        </Link>
      </div>

      <GoalCard
        goal={goal}
        onToggleToday={() =>
          goal.computed.type === "habit" &&
          toggle.mutate({ date: goal.computed.last14[13].date, done: goal.computed.doneToday })
        }
        togglePending={toggle.isPending}
      />

      <section className="space-y-2">
        <p className="text-sm text-slate-600">
          <span className="font-medium text-slate-900">Status: {STATUS_LABEL[goal.status]}</span>
          {goal.status === "parked" && (parkedHoursLeft > 0
              ? ` · can be activated in ${plural(parkedHoursLeft, "hour")}`
              : goal.skipsCoolingOff
                ? " · ready now, one of your first 3 goals (no 48-hour wait)"
                : " · ready to activate")}
        </p>
        <div className="flex flex-wrap gap-2">
          {MOVES[goal.status].map((m) => (
            <Button key={m.to} variant={m.variant} onClick={() => setMoving(m.to)}>
              {m.label}
            </Button>
          ))}
        </div>
        {goal.closeNote && (goal.status === "done" || goal.status === "dropped") && (
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">Close note: {goal.closeNote}</p>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-700">Why it matters</h2>
        <p className="mt-1 text-sm text-slate-600">{goal.why}</p>
      </section>

      {goal.trackingType === "metric" && <ValueStepper goal={goal} />}

      {goal.trackingType === "habit" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Check-ins</h2>
          <CheckinCalendar goalId={goal.id} />
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold text-slate-700">Tasks</h2>
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {goal.tasks.length > 0 && (
            <ul className="divide-y divide-slate-100 border-b border-slate-100">
              {sortTasks(goal.tasks).map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </ul>
          )}
          <QuickAddTask goalId={goal.id} />
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-700">Weekly logs</h2>
        {goal.weeklyLogs.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">No weekly logs yet. They come from the Sunday review.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {goal.weeklyLogs.map((l) => (
              <li key={l.id} className="px-4 py-3 text-sm">
                <p className="font-medium">
                  Week of {formatDay(l.weekOf)} · {formatNumber(l.hoursSpent)} h · score {l.score}/5
                </p>
                {l.finished && <p className="text-slate-600">Finished: {l.finished}</p>}
                {l.blocker && <p className="text-slate-600">Blocker: {l.blocker}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-700">Status history</h2>
        <ol className="mt-2 space-y-2 border-l-2 border-slate-200 pl-4">
          {goal.statusEvents.map((e) => (
            <li key={e.id} className="text-sm">
              <p className="font-medium">
                {e.fromStatus ? `${STATUS_LABEL[e.fromStatus]} → ` : "Created as "}
                {STATUS_LABEL[e.toStatus]}
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {new Date(e.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </span>
              </p>
              {e.reason && e.reason !== "Created" && <p className="whitespace-pre-line text-slate-600">{e.reason}</p>}
            </li>
          ))}
        </ol>
      </section>

      {moving && <StatusChangeDialog goal={goal} to={moving} onClose={() => setMoving(null)} />}
    </Layout>
  );
}

function sortTasks(tasks: Detail["tasks"]) {
  return [...tasks].sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || a.dueDate.localeCompare(b.dueDate));
}

/** Current value with -/+ buttons; saves on demand. */
function ValueStepper({ goal }: { goal: Detail }) {
  const update = useUpdateGoal(goal.id);
  const [value, setValue] = useState(String(goal.currentValue ?? 0));
  useEffect(() => setValue(String(goal.currentValue ?? 0)), [goal.currentValue]);
  const num = Number(value);
  const changed = value !== "" && !Number.isNaN(num) && num !== (goal.currentValue ?? 0);
  const step = (goal.targetValue ?? 0) >= 100 ? 5 : 1;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-slate-700">Current value</h2>
      <div className="mt-2 flex items-center gap-2">
        <button className="h-11 w-11 rounded-lg border border-slate-300 text-lg" onClick={() => setValue(String(Math.max(0, (num || 0) - step)))} aria-label={`Decrease by ${step}`}>
          −
        </button>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Current value"
          className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-center text-lg font-semibold tabular-nums outline-none focus:border-slate-900"
        />
        <button className="h-11 w-11 rounded-lg border border-slate-300 text-lg" onClick={() => setValue(String((num || 0) + step))} aria-label={`Increase by ${step}`}>
          +
        </button>
      </div>
      <p className="mt-1 text-center text-xs text-slate-500">
        of {formatNumber(goal.targetValue ?? 0)} {goal.metric}
      </p>
      {changed && (
        <Button className="mt-3 w-full" disabled={update.isPending} onClick={() => update.mutate({ currentValue: num })}>
          {update.isPending ? "Saving…" : "Save"}
        </Button>
      )}
      <div className="mt-2">
        <ErrorNote message={update.error?.message} />
      </div>
    </section>
  );
}
