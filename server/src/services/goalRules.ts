/**
 * The Telos business rules for goal status changes, as pure functions so they can be
 * unit-tested without a database. The service layer gathers the facts inside one
 * transaction and calls `checkStatusChange`; a non-null result becomes a 409.
 */

export type GoalStatus = "active" | "parked" | "done" | "dropped";
export type TrackingType = "metric" | "habit";

export const MAX_ACTIVE_GOALS = 3;
export const COOLING_OFF_HOURS = 48;
export const MAX_SWAPS_PER_MONTH = 1;
/** The first goals ever activated skip the cooling-off, so a new account can start right away. */
export const STARTER_GOALS = 3;

export interface GoalFacts {
  status: GoalStatus;
  trackingType: TrackingType;
  parkedAt: Date | null;
  deadline: Date | null;
  nextAction: string | null;
  nextActionAt: Date | null;
  closeNote: string | null;
}

/** A status change already recorded this calendar month for any of the user's goals. */
export interface MonthEvent {
  goalId: string;
  fromStatus: GoalStatus | null;
  toStatus: GoalStatus;
  createdAt: Date;
}

export interface StatusChangeInput {
  goalId: string;
  /** The goal as it will be if the change goes through (existing fields merged with the request). */
  goal: GoalFacts;
  to: GoalStatus;
  /** Active goals other than this one. */
  otherActiveCount: number;
  /** All of the user's status events in the current calendar month, any order. */
  monthEvents: MonthEvent[];
  now: Date;
  /** The owner's calendar day for `now`; defaults to the UTC date. */
  today?: Date;
  /** Distinct goals (other than this one) that have ever been Active. */
  everActivatedCount?: number;
  /** Whether this goal has been Active before. */
  wasEverActive?: boolean;
}

const HOUR_MS = 60 * 60 * 1000;

/** Today's date at 00:00 UTC, matching how Postgres DATE columns come back. */
export function startOfDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Counts this month's swaps. A swap is an activation that fills a slot freed by
 * dropping an Active goal earlier in the same month. Returns the swaps already used
 * and whether a drop is still waiting to be "spent" by an activation.
 */
export function countSwaps(events: MonthEvent[]): { used: number; openDrops: number } {
  const sorted = [...events].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let used = 0;
  let openDrops = 0;
  for (const e of sorted) {
    if (e.fromStatus === "active" && e.toStatus === "dropped") openDrops++;
    else if (e.toStatus === "active" && e.fromStatus !== "active" && openDrops > 0) {
      used++;
      openDrops--;
    }
  }
  return { used, openDrops };
}

/** Rule 1, cap: at most 3 Active goals. */
export function checkCap(input: StatusChangeInput): string | null {
  if (input.to !== "active") return null;
  if (input.otherActiveCount >= MAX_ACTIVE_GOALS) {
    return `You already have ${MAX_ACTIVE_GOALS} Active goals. Park, finish or drop one before activating another.`;
  }
  return null;
}

/** True when this goal is one of the first STARTER_GOALS to be activated, so it skips the wait. */
export function isStarterGoal(everActivatedCount: number, wasEverActive: boolean): boolean {
  return !wasEverActive && everActivatedCount < STARTER_GOALS;
}

/** Hours left before a Parked goal can be activated (0 = ready). */
export function hoursUntilActivatable(parkedAt: Date | null, now: Date, starter = false): number {
  if (starter || !parkedAt) return 0;
  const readyAt = parkedAt.getTime() + COOLING_OFF_HOURS * HOUR_MS;
  return Math.max(0, Math.ceil((readyAt - now.getTime()) / HOUR_MS));
}

/**
 * Rule 2, cooling-off: a Parked goal waits 48 hours before it can become Active.
 * Waived for the first 3 goals ever activated.
 */
export function checkCoolingOff(input: StatusChangeInput): string | null {
  const { goal, to, now } = input;
  if (to !== "active" || goal.status !== "parked" || !goal.parkedAt) return null;
  const starter = isStarterGoal(input.everActivatedCount ?? STARTER_GOALS, input.wasEverActive ?? true);
  const hoursLeft = hoursUntilActivatable(goal.parkedAt, now, starter);
  if (hoursLeft > 0) {
    return `This goal has been Parked for less than ${COOLING_OFF_HOURS} hours. It can be activated in ${hoursLeft} ${hoursLeft === 1 ? "hour" : "hours"}.`;
  }
  return null;
}

/**
 * Rule 3, swap limit: at most 1 swap per calendar month (in the owner's time zone;
 * the caller passes only this month's events). Activating a goal after an
 * Active goal was dropped this month counts as the swap; a second one is refused.
 */
export function checkSwapLimit(input: StatusChangeInput): string | null {
  if (input.to !== "active" || input.goal.status === "active") return null;
  const { used, openDrops } = countSwaps(input.monthEvents);
  const wouldBeSwap = openDrops > 0;
  if (wouldBeSwap && used >= MAX_SWAPS_PER_MONTH) {
    return "You've already used this month's swap. Drop-and-replace is limited to once per calendar month.";
  }
  return null;
}

/** Rule 4, required fields: Active needs a plan, Done or Dropped needs a close note. */
export function checkRequiredFields(input: StatusChangeInput): string | null {
  const { goal, to, now } = input;
  const today = input.today ?? startOfDay(now);
  if (to === "active") {
    const missing: string[] = [];
    if (!goal.deadline && goal.trackingType === "metric") missing.push("a deadline");
    if (!goal.nextAction?.trim()) missing.push("a next action");
    if (!goal.nextActionAt) missing.push("a day and time for the next action");
    if (missing.length) return `To activate this goal, add ${joinList(missing)}.`;
    if (goal.deadline && goal.deadline.getTime() <= today.getTime()) {
      return "The deadline must be after today, since an Active goal starts today.";
    }
  }
  if ((to === "done" || to === "dropped") && !goal.closeNote?.trim()) {
    return `Add a close note before marking this goal ${to === "done" ? "Done" : "Dropped"}.`;
  }
  return null;
}

/** Runs every rule in order and returns the first violation, or null if the change is allowed. */
export function checkStatusChange(input: StatusChangeInput): string | null {
  if (input.goal.status === input.to) return `This goal is already ${label(input.to)}.`;
  return (
    checkRequiredFields(input) ?? checkCap(input) ?? checkCoolingOff(input) ?? checkSwapLimit(input)
  );
}

function label(s: GoalStatus) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function joinList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
