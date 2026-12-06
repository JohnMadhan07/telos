import type { Pace } from "../lib/types";

const STYLES: Record<Pace, { label: string; className: string; dot: string }> = {
  on_track: { label: "On track", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  slipping: { label: "Slipping", className: "bg-amber-50 text-amber-800 ring-amber-600/25", dot: "bg-amber-500" },
  behind: { label: "Behind", className: "bg-red-50 text-red-700 ring-red-600/20", dot: "bg-red-500" },
};

export default function PaceBadge({ pace }: { pace: Pace | null }) {
  if (!pace) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
        No pace yet
      </span>
    );
  }
  const s = STYLES[pace];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${s.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </span>
  );
}
