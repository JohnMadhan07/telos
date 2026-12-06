import { formatNumber } from "../lib/format";
import type { Dashboard } from "../lib/types";

function Stat({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${warn ? "text-red-600" : ""}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{sub}</p>
    </div>
  );
}

export default function MetricRow({ headline, weekOf }: { headline: Dashboard["headline"]; weekOf: string }) {
  const { activeGoals, onTrack, hoursThisWeek, tasksDue } = headline;
  return (
    <section aria-label="This week at a glance" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Stat label="Active goals" value={`${activeGoals.count}/${activeGoals.max}`} sub={activeGoals.count < activeGoals.max ? `${activeGoals.max - activeGoals.count} slot free` : "All slots used"} />
      <Stat label="On track" value={`${onTrack.count}/${onTrack.of}`} sub={onTrack.of === 0 ? "No active goals" : onTrack.count === onTrack.of ? "Everything on pace" : `${onTrack.of - onTrack.count} need attention`} warn={onTrack.of > 0 && onTrack.count < onTrack.of} />
      <Stat label={hoursThisWeek.weekOf < weekOf ? "Hours last week" : "Hours this week"} value={formatNumber(hoursThisWeek.spent)} sub={`of ${hoursThisWeek.budget} h budget`} />
      <Stat label="Tasks due" value={String(tasksDue.overdue + tasksDue.thisWeek)} sub={tasksDue.overdue > 0 ? `${tasksDue.overdue} overdue` : "None overdue"} warn={tasksDue.overdue > 0} />
    </section>
  );
}
