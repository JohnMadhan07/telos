import { useState, type FormEvent } from "react";
import { ApiError } from "../lib/api";
import { STATUS_LABEL, toLocalInput } from "../lib/format";
import { useChangeStatus, type StatusChangeInput } from "../lib/goals";
import type { Goal, GoalStatus } from "../lib/types";
import { Button, ErrorNote, Modal, TextArea, TextInput } from "./ui";

/** Asked before a goal is Dropped, so dropping is a decision and not a shrug. */
export const DROP_QUESTIONS = [
  "Is the goal itself wrong, or only the plan for it?",
  "Would parking it for later be enough?",
  "What did you learn from trying?",
  "What will the freed hours go to?",
];

const TITLES: Record<GoalStatus, string> = {
  active: "Activate goal",
  parked: "Park goal",
  done: "Mark goal Done",
  dropped: "Drop goal",
};

type Props = { goal: Goal; to: GoalStatus; onClose: () => void };

/**
 * Collects what the move needs and sends it. When a rule blocks the change,
 * the server's 409 message is shown exactly as sent.
 */
export default function StatusChangeDialog({ goal, to, onClose }: Props) {
  const change = useChangeStatus(goal.id);
  const [deadline, setDeadline] = useState(goal.deadline ?? "");
  const [nextAction, setNextAction] = useState(goal.nextAction ?? "");
  const [nextActionAt, setNextActionAt] = useState(toLocalInput(goal.nextActionAt));
  const [closeNote, setCloseNote] = useState("");
  const [reason, setReason] = useState("");
  const [answers, setAnswers] = useState<string[]>(DROP_QUESTIONS.map(() => ""));

  const err = change.error instanceof ApiError ? change.error : null;
  const fields = err?.fields ?? {};
  const dropReady = to !== "dropped" || answers.every((a) => a.trim());

  function submit(e: FormEvent) {
    e.preventDefault();
    const body: StatusChangeInput = { status: to };
    if (to === "active") {
      if (deadline) body.deadline = deadline;
      if (nextAction.trim()) body.nextAction = nextAction.trim();
      if (nextActionAt) body.nextActionAt = new Date(nextActionAt).toISOString();
    }
    if (to === "done" || to === "dropped") body.closeNote = closeNote.trim() || undefined;
    if (to === "dropped") body.reason = DROP_QUESTIONS.map((q, i) => `${q} ${answers[i].trim()}`).join("\n");
    else if (reason.trim()) body.reason = reason.trim();
    change.mutate(body, { onSuccess: onClose });
  }

  return (
    <Modal title={TITLES[to]} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-slate-600">
          <span className="font-medium text-slate-900">{goal.title}</span>: {STATUS_LABEL[goal.status]} → {STATUS_LABEL[to]}
        </p>

        {to === "active" && (
          <>
            {(goal.trackingType === "metric" || goal.deadline) && (
              <TextInput label={goal.trackingType === "metric" ? "Deadline" : "Deadline (optional)"} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} error={fields.deadline} />
            )}
            <TextInput label="Next action" value={nextAction} onChange={(e) => setNextAction(e.target.value)} error={fields.nextAction} />
            <TextInput label="Day and time" type="datetime-local" value={nextActionAt} onChange={(e) => setNextActionAt(e.target.value)} error={fields.nextActionAt} />
          </>
        )}

        {to === "parked" && (
          <>
            <p className="text-sm text-slate-500">Parking restarts the 48-hour wait before it can be activated again.</p>
            <TextArea label="Why park it? (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          </>
        )}

        {to === "dropped" && (
          <div className="space-y-3 rounded-xl bg-amber-50 p-3">
            <p className="text-sm font-medium text-amber-900">Answer these before dropping it.</p>
            {DROP_QUESTIONS.map((q, i) => (
              <TextArea
                key={q}
                label={`${i + 1}. ${q}`}
                rows={2}
                value={answers[i]}
                onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
              />
            ))}
          </div>
        )}

        {(to === "done" || to === "dropped") && (
          <TextArea
            label="Close note"
            value={closeNote}
            onChange={(e) => setCloseNote(e.target.value)}
            placeholder={to === "done" ? "What you achieved and what helped" : "Why you're letting it go"}
            error={fields.closeNote}
          />
        )}

        <ErrorNote message={err && !err.fields ? err.message : change.error && !err ? "Something went wrong. Try again." : null} />

        <div className="flex gap-2">
          <Button type="submit" variant={to === "dropped" ? "danger" : "primary"} disabled={change.isPending || !dropReady} className="flex-1">
            {change.isPending ? "Saving…" : TITLES[to]}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
