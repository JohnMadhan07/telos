import { useState, type FormEvent } from "react";
import { ApiError } from "../lib/api";
import { capitalize, CATEGORIES, toLocalInput } from "../lib/format";
import type { GoalInput } from "../lib/goals";
import type { Goal } from "../lib/types";
import { Button, ErrorNote, Select, TextArea, TextInput } from "./ui";

type Props = {
  initial?: Goal;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: (input: GoalInput) => void;
  onCancel: () => void;
};

/**
 * Create or edit a goal. New goals pick their tracking type with the spec's one question:
 * "Will there be a day when this is done?" Yes = Metric, no or unsure = Habit.
 */
export default function GoalForm({ initial, submitLabel, pending, error, onSubmit, onCancel }: Props) {
  const editing = Boolean(initial);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState<Goal["category"]>(initial?.category ?? "career");
  const [why, setWhy] = useState(initial?.why ?? "");
  const [finishLine, setFinishLine] = useState<"yes" | "no" | "unsure" | null>(
    initial ? (initial.trackingType === "metric" ? "yes" : "no") : null,
  );
  const [metric, setMetric] = useState(initial?.metric ?? "");
  const [targetValue, setTargetValue] = useState(initial?.targetValue?.toString() ?? "");
  const [currentValue, setCurrentValue] = useState(initial?.currentValue?.toString() ?? "0");
  const [dailyAction, setDailyAction] = useState(initial?.dailyAction ?? "");
  const [daysPerWeek, setDaysPerWeek] = useState(initial?.daysPerWeek?.toString() ?? "5");
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [nextAction, setNextAction] = useState(initial?.nextAction ?? "");
  const [nextActionAt, setNextActionAt] = useState(toLocalInput(initial?.nextActionAt));

  const trackingType = finishLine === null ? null : finishLine === "yes" ? "metric" : "habit";
  const fields = error instanceof ApiError ? (error.fields ?? {}) : {};
  const message = error instanceof ApiError && !error.fields ? error.message : error ? "Please check the highlighted fields." : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!trackingType) return;
    const input: GoalInput = {
      title,
      category,
      why,
      deadline: deadline || null,
      nextAction: nextAction.trim() || null,
      nextActionAt: nextActionAt ? new Date(nextActionAt).toISOString() : null,
    };
    if (!editing) input.trackingType = trackingType;
    if (trackingType === "metric") {
      input.metric = metric.trim() || null;
      input.targetValue = targetValue ? Number(targetValue) : null;
      input.currentValue = currentValue ? Number(currentValue) : 0;
    } else {
      input.dailyAction = dailyAction.trim() || null;
      input.daysPerWeek = daysPerWeek ? Number(daysPerWeek) : null;
    }
    onSubmit(input);
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextInput label="Goal" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Run a half marathon under 2 hours" error={fields.title} required />
      <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as Goal["category"])} error={fields.category}>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {capitalize(c)}
          </option>
        ))}
      </Select>
      <TextArea label="Why it matters" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="The reason you'll read on a bad week" error={fields.why} />

      {!editing && (
        <fieldset>
          <legend className="text-sm font-medium">Will there be a day when this is done?</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["yes", "no", "unsure"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={finishLine === v}
                onClick={() => setFinishLine(v)}
                className={`min-h-11 rounded-lg border text-sm font-medium ${finishLine === v ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}
              >
                {v === "unsure" ? "Not sure" : capitalize(v)}
              </button>
            ))}
          </div>
          {trackingType && (
            <p className="mt-2 text-xs text-slate-500">
              {trackingType === "metric"
                ? "Tracked as a Metric: progress toward a finish line."
                : "Tracked as a Habit: the days you did the minimum action."}
            </p>
          )}
        </fieldset>
      )}

      {trackingType === "metric" && (
        <div className="space-y-4 rounded-xl bg-slate-50 p-3">
          <TextInput label="What you measure" value={metric} onChange={(e) => setMetric(e.target.value)} placeholder="km run" error={fields.metric} />
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Target" type="number" inputMode="decimal" min={0} step="any" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} error={fields.targetValue} />
            <TextInput label="Current" type="number" inputMode="decimal" min={0} step="any" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} error={fields.currentValue} />
          </div>
          <TextInput label="Deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} hint="Needed before the goal can go Active." error={fields.deadline} />
        </div>
      )}

      {trackingType === "habit" && (
        <div className="space-y-4 rounded-xl bg-slate-50 p-3">
          <TextInput label="Minimum daily action" value={dailyAction} onChange={(e) => setDailyAction(e.target.value)} placeholder="3 leads contacted" error={fields.dailyAction} />
          <Select label="Days per week" value={daysPerWeek} onChange={(e) => setDaysPerWeek(e.target.value)} error={fields.daysPerWeek}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
          <TextInput label="Deadline (optional)" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} error={fields.deadline} />
        </div>
      )}

      {trackingType && (
        <>
          <TextInput label="Next action (optional)" value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Tempo run 8 km" error={fields.nextAction} />
          <TextInput label="Day and time" type="datetime-local" value={nextActionAt} onChange={(e) => setNextActionAt(e.target.value)} error={fields.nextActionAt} />
        </>
      )}

      {!editing && <p className="text-xs text-slate-500">New goals start Parked. Your first 3 can be activated right away; after that, each new goal waits 48 hours.</p>}
      <ErrorNote message={message} />

      <div className="flex gap-2">
        <Button type="submit" disabled={pending || !trackingType} className="flex-1">
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
