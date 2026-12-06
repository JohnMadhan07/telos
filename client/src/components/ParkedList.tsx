import { Link } from "react-router-dom";
import { plural } from "../lib/format";
import type { ParkedItem } from "../lib/types";

export default function ParkedList({ items }: { items: ParkedItem[] }) {
  return (
    <section aria-labelledby="parked-heading">
      <h2 id="parked-heading" className="text-sm font-semibold text-slate-700">
        Parked <span className="font-normal text-slate-400">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">Nothing parked. New ideas wait here 48 hours before they can go Active.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {items.map((p) => (
            <li key={p.id}>
              <Link to={`/goals/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  <span className="text-slate-400">{p.code}</span> {p.title}
                </p>
                <p className="truncate text-xs text-slate-500">{p.why}</p>
              </div>
              {p.hoursUntilActivatable > 0 ? (
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {plural(p.hoursUntilActivatable, "hour")} left
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  Ready
                </span>
              )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
