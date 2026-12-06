import { Link } from "react-router-dom";
import { formatDay, formatDayTime, formatNumber, plural } from "../lib/format";
import type { Goal, HabitComputed, MetricComputed } from "../lib/types";
import PaceBadge from "./PaceBadge";

const BAR: Record<string, string> = { on_track: "bg-emerald-500", slipping: "bg-amber-500", behind: "bg-red-500" };

type Props = {
  goal: Goal;
  /** Makes the title a link (e.g. to goal detail). */
  href?: string;
  onToggleToday?: (goal: Goal) => void;
  togglePending?: boolean;
};

export default function GoalCard({ goal, href, onToggleToday, togglePending }: Props) {
  const c = goal.computed;
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {goal.code} · {goal.category}
          </p>
          <h2 className="mt-0.5 text-lg font-semibold leading-snug">
            {href ? (
              <Link to={href} className="hover:underline">
                {goal.title}
              </Link>
            ) : (
              goal.title
            )}
          </h2>
        </div>
        <PaceBadge pace={c.pace} />
      </header>

      {c.type === "metric" ? <MetricBody goal={goal} c={c} /> : <HabitBody goal={goal} c={c} onToggleToday={onToggleToday} pending={togglePending} />}

      {goal.nextAction && (
        <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="text-xs font-medium text-slate-500">Next action</p>
          <p className="mt-0.5 text-sm font-medium">{goal.nextAction}</p>
          {goal.nextActionAt && <p className="mt-0.5 text-xs text-slate-500">{formatDayTime(goal.nextActionAt)}</p>}
        </div>
      )}
    </article>
  );
}

function MetricBody({ goal, c }: { goal: Goal; c: MetricComputed }) {
  const pct = Math.round(c.progress * 100);
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between text-sm">
        <span>
          <span className="font-semibold tabular-nums">{formatNumber(goal.currentValue ?? 0)}</span>
          <span className="text-slate-500">
            {" "}/ {formatNumber(goal.targetValue ?? 0)} {goal.metric}
          </span>
        </span>
        <span className="tabular-nums text-slate-500">{pct}%</span>
      </div>
      <div
        className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${pct}% of target`}
      >
        <div className={`h-full rounded-full ${BAR[c.pace ?? ""] ?? "bg-slate-400"}`} style={{ width: `${pct}%` }} />
        {c.expected !== null && (
          <div
            className="absolute top-0 h-full w-0.5 bg-slate-900/40"
            style={{ left: `calc(${Math.round(c.expected * 100)}% - 1px)` }}
            title={`Expected by today: ${Math.round(c.expected * 100)}%`}
          />
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {c.daysLeft === null
          ? "No deadline set"
          : c.daysLeft < 0
            ? `Deadline passed ${plural(-c.daysLeft, "day")} ago`
            : `${plural(c.daysLeft, "day")} left · due ${formatDay(goal.deadline!)}`}
        {c.expected !== null && ` · expected ${Math.round(c.expected * 100)}% by today`}
      </p>
    </div>
  );
}

function HabitBody({
  goal,
  c,
  onToggleToday,
  pending,
}: {
  goal: Goal;
  c: HabitComputed;
  onToggleToday?: (goal: Goal) => void;
  pending?: boolean;
}) {
  return (
    <div className="mt-4">
      <p className="text-sm text-slate-600">
        {goal.dailyAction} · {goal.daysPerWeek} days a week
      </p>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-2xl font-semibold tabular-nums tracking-tight">
            {c.currentStreak}
            <span className="ml-1 text-sm font-normal text-slate-500">day streak</span>
          </p>
          <p className="text-xs text-slate-500">{Math.round(c.completionRate * 100)}% of planned days, last 14</p>
        </div>
        <button
          type="button"
          onClick={() => onToggleToday?.(goal)}
          disabled={pending}
          aria-pressed={c.doneToday}
          className={`min-h-12 shrink-0 rounded-xl px-4 text-sm font-semibold transition active:scale-95 disabled:opacity-60 ${
            c.doneToday
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {c.doneToday ? "✓ Done today" : "Done today"}
        </button>
      </div>

      <ol className="mt-3 flex gap-1" aria-label="Last 14 days">
        {c.last14.map((d, i) => (
          <li
            key={d.date}
            title={`${formatDay(d.date)}: ${d.done ? "done" : "not done"}`}
            className={`h-3 flex-1 rounded-sm ${d.done ? "bg-emerald-500" : "bg-slate-200"} ${i === 13 ? "ring-2 ring-slate-900/20 ring-offset-1" : ""}`}
          >
            <span className="sr-only">
              {formatDay(d.date)} {d.done ? "done" : "not done"}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
