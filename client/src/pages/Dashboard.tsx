import GoalCard from "../components/GoalCard";
import MetricRow from "../components/MetricRow";
import ParkedList from "../components/ParkedList";
import Layout from "../components/Layout";
import { Link } from "react-router-dom";
import { useDashboard, useToggleToday } from "../lib/dashboard";
import { formatDay } from "../lib/format";
import type { Goal } from "../lib/types";

export default function Dashboard() {
  const { data, isLoading, error, refetch } = useDashboard();
  const toggle = useToggleToday();

  function onToggleToday(goal: Goal) {
    if (!data || goal.computed.type !== "habit") return;
    toggle.mutate({ goalId: goal.id, done: goal.computed.doneToday, today: data.today });
  }

  return (
    <Layout>
        {isLoading && <DashboardSkeleton />}

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            Couldn't load your dashboard.{" "}
            <button className="font-semibold underline" onClick={() => refetch()}>
              Try again
            </button>
          </div>
        )}

        {data && (
          <>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm text-slate-500">Week of {formatDay(data.weekOf)}</p>
                <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
              </div>
              {data.lastReview && (
                <div className="text-right">
                  <p className="text-xs text-slate-500">Last review</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {data.lastReview.score}
                    <span className="text-sm font-normal text-slate-400">/5</span>
                  </p>
                </div>
              )}
            </div>

            <MetricRow headline={data.headline} weekOf={data.weekOf} />

            <ReviewPrompt today={data.today} lastReviewWeek={data.lastReview?.weekOf ?? null} hasActive={data.activeGoals.length > 0} />

            {toggle.isError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                That check-in didn't save. {toggle.error.message}
              </p>
            )}

            <section aria-label="Active goals" className="space-y-3">
              {data.activeGoals.map((g) => (
                <GoalCard
                  key={g.id}
                  goal={g}
                  href={`/goals/${g.id}`}
                  onToggleToday={onToggleToday}
                  togglePending={toggle.isPending && toggle.variables?.goalId === g.id}
                />
              ))}
              {Array.from({ length: data.headline.activeGoals.max - data.activeGoals.length }, (_, i) => (
                <div
                  key={`empty-${i}`}
                  className="rounded-2xl border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-500"
                >
                  Open slot.{" "}
                  {data.parked.some((p) => p.hoursUntilActivatable === 0) ? (
                    <>Activate a Parked goal that's ready.</>
                  ) : (
                    <Link to="/goals/new" className="font-medium text-slate-900 underline">Add a goal</Link>
                  )}
                </div>
              ))}
            </section>

            <ParkedList items={data.parked} />
          </>
        )}
    </Layout>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Loading">
      <div className="h-8 w-40 rounded bg-slate-200" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-slate-200" />
        ))}
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="h-44 rounded-2xl bg-slate-200" />
      ))}
    </div>
  );
}

/** The week a review today is about: last week on a Sunday, otherwise this week (matches the server). */
function reviewWeekOf(today: string) {
  const d = new Date(`${today}T00:00:00Z`);
  const back = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

function ReviewPrompt({ today, lastReviewWeek, hasActive }: { today: string; lastReviewWeek: string | null; hasActive: boolean }) {
  const week = reviewWeekOf(today);
  const isSunday = new Date(`${today}T00:00:00Z`).getUTCDay() === 0;
  if (!hasActive || (lastReviewWeek && lastReviewWeek >= week)) return null;
  return (
    <Link
      to="/review"
      className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 ${
        isSunday ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-900"
      }`}
    >
      <span>
        <span className="block font-semibold">{isSunday ? "It's review day" : "Weekly review"}</span>
        <span className={`block text-sm ${isSunday ? "text-slate-300" : "text-slate-500"}`}>
          Log the week of {formatDay(week)}. About 10 minutes.
        </span>
      </span>
      <span aria-hidden className="text-xl">›</span>
    </Link>
  );
}
