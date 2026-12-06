import { useState } from "react";
import { toIsoDay, todayIso } from "../lib/format";
import { useCheckins, useToggleCheckin } from "../lib/goals";

/** Month calendar of a habit goal's check-ins. Tap a day (today or earlier) to mark or undo it. */
export default function CheckinCalendar({ goalId }: { goalId: string }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const first = toIsoDay(month);
  const last = toIsoDay(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const today = todayIso();
  const { data } = useCheckins(goalId, first, last < today ? last : today < first ? first : today);
  const toggle = useToggleCheckin(goalId);
  const done = new Set((data ?? []).map((c) => c.checkDate));

  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = month.getDay(); // Sunday first, matching weekly logs
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const isCurrentMonth = first.slice(0, 7) === today.slice(0, 7);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month">
          ‹
        </button>
        <p className="text-sm font-medium">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
        <button
          className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          disabled={isCurrentMonth}
          aria-label="Next month"
        >
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (day === null) return <span key={`x${i}`} />;
          const iso = toIsoDay(new Date(month.getFullYear(), month.getMonth(), day));
          const future = iso > today;
          const isDone = done.has(iso);
          return (
            <button
              key={iso}
              disabled={future || toggle.isPending}
              onClick={() => toggle.mutate({ date: iso, done: isDone })}
              aria-pressed={isDone}
              aria-label={`${iso} ${isDone ? "done" : "not done"}`}
              className={`aspect-square rounded-lg text-sm tabular-nums ${
                isDone ? "bg-emerald-500 font-semibold text-white" : future ? "text-slate-300" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              } ${iso === today ? "ring-2 ring-slate-900/30" : ""}`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
