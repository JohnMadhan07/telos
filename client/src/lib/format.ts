/** "Mon 7 Dec, 9:00 AM" in the browser's time zone. */
export function formatDayTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "13 Dec" from a YYYY-MM-DD date. */
export function formatDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function formatNumber(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Today's date as YYYY-MM-DD in the browser's time zone. */
export function todayIso() {
  const d = new Date();
  return toIsoDay(d);
}

export function toIsoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** ISO instant to the value a datetime-local input expects. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${toIsoDay(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export const STATUS_LABEL = { active: "Active", parked: "Parked", done: "Done", dropped: "Dropped" } as const;
export const CATEGORIES = ["career", "learning", "income", "health", "personal"] as const;

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
