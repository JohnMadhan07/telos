/**
 * JSON-friendly output: Prisma Decimals become numbers and DATE columns become
 * "YYYY-MM-DD" strings, so the client never has to guess.
 */
const DATE_ONLY_FIELDS = new Set(["startDate", "deadline", "dueDate", "weekOf", "checkDate", "today", "weekEnd", "defaultWeekOf"]);

export function serialize<T>(value: T): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(serialize);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if (isDecimal(value)) return Number(value.toString());
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = DATE_ONLY_FIELDS.has(k) && v instanceof Date ? v.toISOString().slice(0, 10) : serialize(v);
    }
    return out;
  }
  return value;
}

function isDecimal(v: object): v is { toString(): string } {
  return typeof (v as { toFixed?: unknown }).toFixed === "function" && typeof (v as { d?: unknown }).d !== "undefined";
}
