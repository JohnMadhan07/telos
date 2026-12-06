import { Link, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import PaceBadge from "../components/PaceBadge";
import { STATUS_LABEL } from "../lib/format";
import { useGoals } from "../lib/goals";
import type { GoalStatus } from "../lib/types";

const TABS: GoalStatus[] = ["active", "parked", "done", "dropped"];

export default function Goals() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get("status") as GoalStatus) ? params.get("status") : "active") as GoalStatus;
  const { data: all, isLoading } = useGoals();
  const goals = (all ?? []).filter((g) => g.status === tab);

  return (
    <Layout>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Goals</h1>
        <Link to="/goals/new" className="flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800">
          + New goal
        </Link>
      </div>

      <div role="tablist" className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
        {TABS.map((t) => {
          const count = (all ?? []).filter((g) => g.status === t).length;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setParams({ status: t }, { replace: true })}
              className={`min-h-10 rounded-lg text-sm font-medium ${tab === t ? "bg-white shadow-sm" : "text-slate-500"}`}
            >
              {STATUS_LABEL[t]}
              {count > 0 && <span className="ml-1 text-xs text-slate-400">{count}</span>}
            </button>
          );
        })}
      </div>

      {isLoading && <div className="h-24 animate-pulse rounded-xl bg-slate-200" />}

      {!isLoading && goals.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
          <p className="font-medium">No {STATUS_LABEL[tab]} goals</p>
          <p className="mt-1 text-sm text-slate-500">
            {tab === "active" && "Add a goal, then activate it from its page. Your first 3 skip the 48-hour wait."}
            {tab === "parked" && "New goals land here first."}
            {tab === "done" && "Finished goals will show here."}
            {tab === "dropped" && "Goals you let go of will show here."}
          </p>
        </div>
      )}

      <ul className="space-y-2">
        {goals.map((g) => (
          <li key={g.id}>
            <Link to={`/goals/${g.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-slate-300">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <span className="text-slate-400">{g.code}</span> {g.title}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {g.trackingType === "metric"
                    ? `${g.currentValue ?? 0} / ${g.targetValue} ${g.metric}`
                    : `${g.dailyAction} · ${g.daysPerWeek} days a week`}
                </p>
              </div>
              {g.status === "active" && <PaceBadge pace={g.computed.pace} />}
            </Link>
          </li>
        ))}
      </ul>
    </Layout>
  );
}
