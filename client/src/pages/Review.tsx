import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import PaceBadge from "../components/PaceBadge";
import { QuickAddTask } from "../components/TaskList";
import { Button, ErrorNote } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { formatDay, formatNumber, plural, toLocalInput } from "../lib/format";
import { usePutLog, useRefreshAfterReview, useReviewWeek } from "../lib/review";
import type { ReviewGoal, ReviewWeek } from "../lib/types";

const STEPS = [
  { title: "Update progress", hint: "Where does each Active goal stand today?" },
  { title: "Log the week", hint: "Hours, what you finished, what got in the way, and a score." },
  { title: "Check the pace", hint: "Fix anything marked Behind: adjust the target or plan time." },
  { title: "Set next actions", hint: "One concrete next step per goal, with a day and time." },
  { title: "Confirm", hint: "The week at a glance." },
] as const;

/** What the person is editing for one goal during the review. Strings mirror the inputs. */
type Draft = {
  currentValue: string;
  hours: string;
  finished: string;
  blocker: string;
  score: number | null;
  targetValue: string;
  deadline: string;
  daysPerWeek: string;
  nextAction: string;
  nextActionAt: string;
};

function draftFor(g: ReviewGoal): Draft {
  return {
    currentValue: String(g.currentValue ?? 0),
    hours: g.log ? String(g.log.hoursSpent) : "",
    finished: g.log?.finished ?? "",
    blocker: g.log?.blocker ?? "",
    score: g.log?.score ?? null,
    targetValue: String(g.targetValue ?? ""),
    deadline: g.deadline ?? "",
    daysPerWeek: String(g.daysPerWeek ?? ""),
    nextAction: g.nextAction ?? "",
    nextActionAt: toLocalInput(g.nextActionAt),
  };
}

function shiftWeek(weekOf: string, weeks: number) {
  const d = new Date(`${weekOf}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

export default function Review() {
  const [weekOf, setWeekOf] = useState<string | undefined>();
  const { data, isLoading, error, refetch } = useReviewWeek(weekOf);
  const [step, setStep] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loadedWeek, setLoadedWeek] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, Record<string, string>>>({});
  const [saving, setSaving] = useState(false);
  const startedAt = useRef(Date.now());
  const putLog = usePutLog();
  const refresh = useRefreshAfterReview();
  const topRef = useRef<HTMLDivElement>(null);

  const [resumed, setResumed] = useState(false);
  const [reviewedBefore, setReviewedBefore] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // Fill the drafts once per week; later refetches (after saving) must not wipe edits.
  // Unsaved edits and the current step are kept on this device, so leaving the review
  // (or reloading) and coming back picks up where you were.
  useEffect(() => {
    if (!data || loadedWeek === data.weekOf) return;
    const kept = readKept(data.weekOf);
    const fresh = Object.fromEntries(data.goals.map((g) => [g.id, { ...draftFor(g), ...(kept?.drafts[g.id] ?? {}) }]));
    setDrafts(fresh);
    setLoadedWeek(data.weekOf);
    // A week that already has an entry for every Active goal opens on its saved summary.
    const done = data.goals.length > 0 && data.goals.every((g) => g.log);
    setReviewedBefore(!kept && done);
    setStep(kept ? Math.min(kept.step, STEPS.length - 1) : done ? STEPS.length - 1 : 0);
    const changed = data.goals.some((g) => JSON.stringify(fresh[g.id]) !== JSON.stringify(draftFor(g)));
    setResumed(Boolean(kept && (kept.step > 0 || changed)));
    setFieldErrors({});
    setSaveError(null);
  }, [data, loadedWeek]);

  useEffect(() => {
    if (!loadedWeek || !data || loadedWeek !== data.weekOf) return;
    if (step === STEPS.length - 1) forgetKept(loadedWeek);
    else writeKept(loadedWeek, { step, drafts });
  }, [loadedWeek, data, step, drafts]);

  function startOver() {
    if (!data) return;
    forgetKept(data.weekOf);
    setDrafts(Object.fromEntries(data.goals.map((g) => [g.id, draftFor(g)])));
    setStep(0);
    setResumed(false);
    setFieldErrors({});
    setSaveError(null);
  }

  useEffect(() => {
    topRef.current?.scrollIntoView({ block: "start" });
  }, [step]);

  const set = (id: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  if (isLoading || (data && loadedWeek !== data.weekOf)) {
    return (
      <Layout>
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
      </Layout>
    );
  }
  if (error || !data) {
    return (
      <Layout>
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          Couldn't load the review. {error?.message}{" "}
          <button className="font-semibold underline" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      </Layout>
    );
  }

  const goals = data.goals;
  const isCurrentDefault = data.weekOf === data.defaultWeekOf;
  const canGoForward = data.weekOf < data.defaultWeekOf || shiftWeek(data.weekOf, 1) <= data.today;

  async function saveStep(): Promise<boolean> {
    setSaveError(null);
    const errors: Record<string, Record<string, string>> = {};
    const patches: { id: string; body: Record<string, unknown> }[] = [];

    for (const g of goals) {
      const d = drafts[g.id];
      const e: Record<string, string> = {};
      if (step === 0 && g.trackingType === "metric") {
        const v = Number(d.currentValue);
        if (d.currentValue === "" || Number.isNaN(v) || v < 0) e.currentValue = "Enter 0 or more.";
        else if (v !== (g.currentValue ?? 0)) patches.push({ id: g.id, body: { currentValue: v } });
      }
      if (step === 1) {
        const h = Number(d.hours || 0);
        if (Number.isNaN(h) || h < 0) e.hours = "Enter 0 or more hours.";
        if (!d.score) e.score = "Pick a score from 1 to 5.";
      }
      if (step === 2) {
        const body: Record<string, unknown> = {};
        if (g.trackingType === "metric") {
          const t = Number(d.targetValue);
          if (!(t > 0)) e.targetValue = "Must be greater than 0.";
          else if (t !== g.targetValue) body.targetValue = t;
          if (!d.deadline) e.deadline = "An Active metric goal needs a deadline.";
          else if (d.deadline !== g.deadline) body.deadline = d.deadline;
        } else {
          const n = Number(d.daysPerWeek);
          if (!Number.isInteger(n) || n < 1 || n > 7) e.daysPerWeek = "1 to 7.";
          else if (n !== g.daysPerWeek) body.daysPerWeek = n;
          if (d.deadline !== (g.deadline ?? "")) body.deadline = d.deadline || null;
        }
        if (Object.keys(body).length) patches.push({ id: g.id, body });
      }
      if (step === 3) {
        if (!d.nextAction.trim()) e.nextAction = "Required.";
        if (!d.nextActionAt) e.nextActionAt = "Pick a day and time.";
        if (!e.nextAction && !e.nextActionAt) {
          const at = new Date(d.nextActionAt).toISOString();
          if (d.nextAction.trim() !== g.nextAction || at !== (g.nextActionAt && new Date(g.nextActionAt).toISOString())) {
            patches.push({ id: g.id, body: { nextAction: d.nextAction.trim(), nextActionAt: at } });
          }
        }
      }
      if (Object.keys(e).length) errors[g.id] = e;
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setSaveError("Please fill in the highlighted fields.");
      return false;
    }

    setSaving(true);
    let current: string | null = null;
    try {
      if (step === 1) {
        for (const g of goals) {
          current = g.id;
          const d = drafts[g.id];
          await putLog.mutateAsync({
            goalId: g.id,
            weekOf: data!.weekOf,
            hoursSpent: Number(d.hours || 0),
            finished: d.finished.trim() || null,
            blocker: d.blocker.trim() || null,
            score: d.score!,
          });
        }
      }
      for (const p of patches) {
        current = p.id;
        await api(`/goals/${p.id}`, { method: "PATCH", body: p.body });
      }
      await refresh();
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        const goal = goals.find((g) => g.id === current);
        if (err.fields && current) setFieldErrors({ [current]: err.fields });
        setSaveError(goal ? `${goal.code}: ${err.message}` : err.message);
      } else {
        setSaveError("Couldn't save. Check your connection and try again.");
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function next() {
    if (await saveStep()) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 2500);
    }
  }

  function editReview() {
    setReviewedBefore(false);
    setStep(0);
  }

  const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));

  return (
    <Layout>
      <div ref={topRef} className="scroll-mt-20 space-y-1">
        <p className="text-sm text-slate-500">Weekly review</p>
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setWeekOf(shiftWeek(data.weekOf, -1))}
            className="h-10 w-10 shrink-0 rounded-lg text-xl text-slate-500 hover:bg-slate-100"
            aria-label="Previous week"
          >
            ‹
          </button>
          <h1 className="text-center text-xl font-semibold tracking-tight">
            {formatDay(data.weekOf)} – {formatDay(data.weekEnd)}
          </h1>
          <button
            onClick={() => setWeekOf(shiftWeek(data.weekOf, 1))}
            disabled={!canGoForward}
            className="h-10 w-10 shrink-0 rounded-lg text-xl text-slate-500 hover:bg-slate-100 disabled:opacity-30"
            aria-label="Next week"
          >
            ›
          </button>
        </div>
        {!isCurrentDefault && (
          <p className="text-center text-xs text-slate-500">
            Not the usual review week.{" "}
            <button className="font-medium underline" onClick={() => setWeekOf(data.defaultWeekOf)}>
              Go to {formatDay(data.defaultWeekOf)}
            </button>
          </p>
        )}
      </div>

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600">
          <p>There are no Active goals to review.</p>
          <Link to="/goals" className="mt-2 inline-block font-medium text-slate-900 underline">
            Go to goals
          </Link>
        </div>
      ) : (
        <>
          {resumed && step < STEPS.length - 1 && (
            <p className="flex items-center justify-between gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">
              <span>Picked up where you left off.</span>
              <button className="shrink-0 font-medium underline" onClick={startOver}>
                Start over
              </button>
            </p>
          )}
          {reviewedBefore ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              ✓ This week is reviewed. Everything below is saved. Tap Edit review to change it.
            </p>
          ) : (
            <StepHeader step={step} saved={savedFlash} onJump={(i) => i < step && setStep(i)} />
          )}

          {step === 0 && goals.map((g) => <ProgressStep key={g.id} goal={g} draft={drafts[g.id]} set={set} errors={fieldErrors[g.id]} />)}
          {step === 1 && goals.map((g) => <LogStep key={g.id} goal={g} draft={drafts[g.id]} set={set} errors={fieldErrors[g.id]} />)}
          {step === 2 && <PaceStep goals={goals} drafts={drafts} set={set} errors={fieldErrors} />}
          {step === 3 && goals.map((g) => <NextActionStep key={g.id} goal={g} draft={drafts[g.id]} set={set} errors={fieldErrors[g.id]} />)}
          {step === 4 && <ConfirmStep data={data} minutes={reviewedBefore ? null : minutes} />}

          <ErrorNote message={saveError} />

          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur">
            {reviewedBefore ? (
              <Button variant="secondary" className="flex-1" onClick={editReview}>
                Edit review
              </Button>
            ) : (
              step > 0 && (
                <Button variant="secondary" className="flex-1" disabled={saving} onClick={() => setStep(step - 1)}>
                  Back
                </Button>
              )
            )}
            {step < STEPS.length - 1 ? (
              <Button className="flex-[2]" disabled={saving} onClick={next}>
                {saving ? "Saving…" : step === 3 ? "Save and finish" : "Save and continue"}
              </Button>
            ) : (
              <DoneButton />
            )}
          </div>
        </>
      )}
    </Layout>
  );
}

type Kept = { step: number; drafts: Record<string, Partial<Draft>> };
const keptKey = (weekOf: string) => `telos:review:${weekOf}`;

function readKept(weekOf: string): Kept | null {
  try {
    const raw = localStorage.getItem(keptKey(weekOf));
    return raw ? (JSON.parse(raw) as Kept) : null;
  } catch {
    return null;
  }
}

function writeKept(weekOf: string, kept: Kept) {
  try {
    localStorage.setItem(keptKey(weekOf), JSON.stringify(kept));
  } catch {
    // Private mode or full storage: the review still works, it just won't resume.
  }
}

function forgetKept(weekOf: string) {
  try {
    localStorage.removeItem(keptKey(weekOf));
  } catch {
    // ignore
  }
}

function DoneButton() {
  const navigate = useNavigate();
  return (
    <Button className="flex-[2]" onClick={() => navigate("/")}>
      Done, back to dashboard
    </Button>
  );
}

function StepHeader({ step, saved, onJump }: { step: number; saved: boolean; onJump: (i: number) => void }) {
  return (
    <div>
      <ol className="flex gap-1" aria-label="Review steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex-1">
            <button
              onClick={() => onJump(i)}
              disabled={i >= step}
              aria-current={i === step ? "step" : undefined}
              aria-label={`Step ${i + 1}: ${s.title}`}
              className={`block h-1.5 w-full rounded-full ${i <= step ? "bg-slate-900" : "bg-slate-200"}`}
            />
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-400">
        Step {step + 1} of {STEPS.length}
        {saved && <span className="ml-2 normal-case tracking-normal text-emerald-600">✓ Saved</span>}
      </p>
      <h2 className="text-lg font-semibold">{STEPS[step].title}</h2>
      <p className="text-sm text-slate-600">{STEPS[step].hint}</p>
    </div>
  );
}

type StepProps = {
  goal: ReviewGoal;
  draft: Draft;
  set: (id: string, patch: Partial<Draft>) => void;
  errors?: Record<string, string>;
};

function GoalBox({ goal, children, badge = false }: { goal: ReviewGoal; children: React.ReactNode; badge?: boolean }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {goal.code} · {goal.trackingType}
          </p>
          <h3 className="font-semibold leading-snug">{goal.title}</h3>
        </div>
        {badge && <PaceBadge pace={goal.computed.pace} />}
      </header>
      {children}
    </section>
  );
}

const inputCls =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10";

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1 text-sm text-red-600">{msg}</p> : null;
}

function ProgressStep({ goal, draft, set, errors }: StepProps) {
  if (goal.computed.type === "habit") {
    const c = goal.computed;
    return (
      <GoalBox goal={goal}>
        <p className="text-sm text-slate-600">
          Habits update from check-ins. Last 14 days: {Math.round(c.completionRate * 100)}% of planned days, {c.currentStreak}-day streak.
        </p>
        <ol className="mt-2 flex gap-1" aria-label="Last 14 days">
          {c.last14.map((d) => (
            <li key={d.date} className={`h-3 flex-1 rounded-sm ${d.done ? "bg-emerald-500" : "bg-slate-200"}`} title={formatDay(d.date)} />
          ))}
        </ol>
        <Link to={`/goals/${goal.id}`} className="mt-2 inline-block text-sm font-medium underline">
          Fix a missed check-in
        </Link>
      </GoalBox>
    );
  }
  const num = Number(draft.currentValue) || 0;
  const step = (goal.targetValue ?? 0) >= 100 ? 5 : 1;
  return (
    <GoalBox goal={goal}>
      <div className="flex items-center gap-2">
        <button className="h-11 w-11 shrink-0 rounded-lg border border-slate-300 text-lg" onClick={() => set(goal.id, { currentValue: String(Math.max(0, num - step)) })} aria-label={`Decrease by ${step}`}>
          −
        </button>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={draft.currentValue}
          onChange={(e) => set(goal.id, { currentValue: e.target.value })}
          aria-label={`Current value for ${goal.title}`}
          className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-center text-lg font-semibold tabular-nums outline-none focus:border-slate-900"
        />
        <button className="h-11 w-11 shrink-0 rounded-lg border border-slate-300 text-lg" onClick={() => set(goal.id, { currentValue: String(num + step) })} aria-label={`Increase by ${step}`}>
          +
        </button>
      </div>
      <p className="mt-1 text-center text-xs text-slate-500">
        of {formatNumber(goal.targetValue ?? 0)} {goal.metric} · was {formatNumber(goal.currentValue ?? 0)}
      </p>
      <FieldError msg={errors?.currentValue} />
    </GoalBox>
  );
}

function LogStep({ goal, draft, set, errors }: StepProps) {
  return (
    <GoalBox goal={goal}>
      <div className="space-y-3">
        <div>
          <label className="text-sm font-medium" htmlFor={`h-${goal.id}`}>
            Hours spent
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id={`h-${goal.id}`}
              type="number"
              inputMode="decimal"
              min={0}
              step={0.5}
              placeholder="0"
              value={draft.hours}
              onChange={(e) => set(goal.id, { hours: e.target.value })}
              className="h-11 w-24 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-center text-base tabular-nums outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
            <div className="flex gap-1">
              {[1, 2, 3, 5].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => set(goal.id, { hours: String((Number(draft.hours) || 0) + h) })}
                  className="h-9 rounded-lg border border-slate-200 px-2.5 text-sm text-slate-600 hover:bg-slate-50"
                >
                  +{h}
                </button>
              ))}
            </div>
          </div>
          <FieldError msg={errors?.hours} />
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor={`f-${goal.id}`}>
            Finished <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea id={`f-${goal.id}`} rows={2} value={draft.finished} onChange={(e) => set(goal.id, { finished: e.target.value })} className={`${inputCls} mt-1`} />
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor={`b-${goal.id}`}>
            Blocker <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea id={`b-${goal.id}`} rows={2} value={draft.blocker} onChange={(e) => set(goal.id, { blocker: e.target.value })} className={`${inputCls} mt-1`} />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Score for the week</legend>
          <div className="mt-1 grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={draft.score === s}
                onClick={() => set(goal.id, { score: s })}
                className={`h-11 rounded-lg border text-base font-semibold tabular-nums transition ${
                  draft.score === s ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-slate-400">
            <span>Rough week</span>
            <span>Great week</span>
          </div>
          <FieldError msg={errors?.score} />
        </fieldset>
      </div>
    </GoalBox>
  );
}

function PaceStep({
  goals,
  drafts,
  set,
  errors,
}: {
  goals: ReviewGoal[];
  drafts: Record<string, Draft>;
  set: StepProps["set"];
  errors: Record<string, Record<string, string>>;
}) {
  const behind = goals.filter((g) => g.computed.pace === "behind");
  return (
    <>
      <p className={`rounded-lg px-3 py-2 text-sm ${behind.length ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>
        {behind.length === 0
          ? "Nothing is Behind. You can still adjust any goal below."
          : `${plural(behind.length, "goal")} ${behind.length === 1 ? "is" : "are"} Behind. Adjust the target or plan time for ${behind.length === 1 ? "it" : "each"}.`}
      </p>
      {goals.map((g) => (
        <PaceGoal key={g.id} goal={g} draft={drafts[g.id]} set={set} errors={errors[g.id]} />
      ))}
    </>
  );
}

function PaceGoal({ goal, draft, set, errors }: StepProps) {
  const isBehind = goal.computed.pace === "behind";
  const [open, setOpen] = useState(isBehind);
  const c = goal.computed;
  const summary = useMemo(() => {
    if (c.type === "metric") {
      return `${Math.round(c.progress * 100)}% done${c.expected !== null ? `, ${Math.round(c.expected * 100)}% expected by today` : ""}${c.daysLeft !== null ? ` · ${plural(c.daysLeft, "day")} left` : ""}`;
    }
    return `${Math.round(c.completionRate * 100)}% of planned days in the last 14`;
  }, [c]);

  return (
    <GoalBox goal={goal} badge>
      <p className="text-sm text-slate-600">{summary}</p>
      {!open ? (
        <button onClick={() => setOpen(true)} className="mt-2 text-sm font-medium underline">
          Adjust this goal
        </button>
      ) : (
        <div className="mt-3 space-y-4 border-t border-slate-100 pt-3">
          <div>
            <p className="text-sm font-semibold">Adjust the target</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {goal.trackingType === "metric" ? (
                <label className="text-sm">
                  Target ({goal.metric})
                  <input type="number" inputMode="decimal" min={0} step="any" value={draft.targetValue} onChange={(e) => set(goal.id, { targetValue: e.target.value })} className={`${inputCls} mt-1`} />
                  <FieldError msg={errors?.targetValue} />
                </label>
              ) : (
                <label className="text-sm">
                  Days per week
                  <input type="number" inputMode="numeric" min={1} max={7} value={draft.daysPerWeek} onChange={(e) => set(goal.id, { daysPerWeek: e.target.value })} className={`${inputCls} mt-1`} />
                  <FieldError msg={errors?.daysPerWeek} />
                </label>
              )}
              <label className="text-sm">
                Deadline{goal.trackingType === "habit" && <span className="text-slate-400"> (optional)</span>}
                <input type="date" value={draft.deadline} onChange={(e) => set(goal.id, { deadline: e.target.value })} className={`${inputCls} mt-1`} />
                <FieldError msg={errors?.deadline} />
              </label>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Plan time</p>
            {goal.openTasks.length > 0 ? (
              <ul className="mt-1 space-y-1 text-sm text-slate-600">
                {goal.openTasks.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex justify-between gap-2">
                    <span className="truncate">{t.title}</span>
                    <span className="shrink-0 tabular-nums text-slate-400">{formatDay(t.dueDate)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-slate-500">No open tasks yet. Add one with a due date.</p>
            )}
            <div className="-mx-4 -mb-2">
              <QuickAddTask goalId={goal.id} />
            </div>
          </div>
        </div>
      )}
    </GoalBox>
  );
}

function NextActionStep({ goal, draft, set, errors }: StepProps) {
  return (
    <GoalBox goal={goal}>
      <div className="space-y-3">
        <label className="block text-sm font-medium">
          Next action
          <input value={draft.nextAction} onChange={(e) => set(goal.id, { nextAction: e.target.value })} placeholder="e.g. Draft the intro section" className={`${inputCls} mt-1 font-normal`} />
          <FieldError msg={errors?.nextAction} />
        </label>
        <label className="block text-sm font-medium">
          Day and time
          <input type="datetime-local" value={draft.nextActionAt} onChange={(e) => set(goal.id, { nextActionAt: e.target.value })} className={`${inputCls} mt-1 font-normal`} />
          <FieldError msg={errors?.nextActionAt} />
        </label>
      </div>
    </GoalBox>
  );
}

function ConfirmStep({ data, minutes }: { data: ReviewWeek; minutes: number | null }) {
  const pct = data.budget > 0 ? Math.min(100, Math.round((data.totalHours / data.budget) * 100)) : 0;
  const over = data.totalHours > data.budget;
  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm text-slate-500">Hours logged for the week</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
          {formatNumber(data.totalHours)}
          <span className="ml-1 text-base font-normal text-slate-500">of {data.budget} h budget</span>
        </p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Hours against budget">
          <div className={`h-full rounded-full ${over ? "bg-amber-500" : "bg-slate-900"}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {over
            ? `${formatNumber(data.totalHours - data.budget)} h over budget.`
            : `${formatNumber(data.budget - data.totalHours)} h under budget.`}
          {data.averageScore !== null && ` · Average score ${data.averageScore}/5`}
        </p>
      </section>

      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {data.goals.map((g) => (
          <li key={g.id} className="px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate font-medium">
                {g.code} {g.title}
              </p>
              <PaceBadge pace={g.computed.pace} />
            </div>
            <p className="mt-0.5 text-slate-600">
              {g.trackingType === "metric" && `${formatNumber(g.currentValue ?? 0)} / ${formatNumber(g.targetValue ?? 0)} ${g.metric} · `}
              {g.log ? `${formatNumber(g.log.hoursSpent)} h · score ${g.log.score}/5` : "No entry"}
              {g.nextAction && ` · next: ${g.nextAction}`}
            </p>
          </li>
        ))}
        {data.otherLogs.map((l) => (
          <li key={l.id} className="px-4 py-3 text-sm text-slate-500">
            {l.goal.code} {l.goal.title} ({l.goal.status}) · {formatNumber(l.hoursSpent)} h · score {l.score}/5
          </li>
        ))}
      </ul>

      {minutes !== null && <p className="text-center text-xs text-slate-500">Review saved. It took about {plural(minutes, "minute")}.</p>}
    </>
  );
}
