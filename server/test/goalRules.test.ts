import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkCap,
  checkCoolingOff,
  checkRequiredFields,
  checkStatusChange,
  checkSwapLimit,
  countSwaps,
  hoursUntilActivatable,
  type GoalFacts,
  type MonthEvent,
  type StatusChangeInput,
} from "../src/services/goalRules.js";

const NOW = new Date("2026-12-08T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000);

const parkedGoal = (over: Partial<GoalFacts> = {}): GoalFacts => ({
  status: "parked",
  trackingType: "metric",
  parkedAt: hoursAgo(72),
  deadline: new Date("2027-03-01T00:00:00Z"),
  nextAction: "Run 5 km",
  nextActionAt: new Date("2026-12-09T06:00:00Z"),
  closeNote: null,
  ...over,
});

const input = (over: Partial<StatusChangeInput> = {}): StatusChangeInput => ({
  goalId: "g-new",
  goal: parkedGoal(),
  to: "active",
  otherActiveCount: 0,
  monthEvents: [],
  now: NOW,
  ...over,
});

const ev = (goalId: string, fromStatus: MonthEvent["fromStatus"], toStatus: MonthEvent["toStatus"], h: number): MonthEvent => ({
  goalId,
  fromStatus,
  toStatus,
  createdAt: hoursAgo(h),
});

describe("rule 1: at most 3 Active goals", () => {
  it("allows activating with 2 others Active", () => {
    assert.equal(checkCap(input({ otherActiveCount: 2 })), null);
  });
  it("refuses a 4th Active goal with a clear message", () => {
    assert.match(checkCap(input({ otherActiveCount: 3 }))!, /already have 3 Active goals/);
  });
  it("does not apply to other moves", () => {
    assert.equal(checkCap(input({ to: "parked", otherActiveCount: 3 })), null);
  });
});

describe("rule 2: 48-hour cooling-off in Parked", () => {
  it("refuses activation when parked 47 hours ago and says how long is left", () => {
    const msg = checkCoolingOff(input({ goal: parkedGoal({ parkedAt: hoursAgo(47) }) }));
    assert.match(msg!, /in 1 hour\./);
  });
  it("refuses a goal parked just now", () => {
    assert.match(checkCoolingOff(input({ goal: parkedGoal({ parkedAt: NOW }) }))!, /in 48 hours/);
  });
  it("allows activation at exactly 48 hours", () => {
    assert.equal(checkCoolingOff(input({ goal: parkedGoal({ parkedAt: hoursAgo(48) }) })), null);
  });
  it("does not apply when re-activating a Done goal", () => {
    assert.equal(checkCoolingOff(input({ goal: parkedGoal({ status: "done", parkedAt: hoursAgo(1) }) })), null);
  });
});

describe("rule 3: at most 1 swap per calendar month", () => {
  it("allows activation when nothing was dropped this month", () => {
    assert.equal(checkSwapLimit(input({ monthEvents: [ev("a", "parked", "active", 100)] })), null);
  });
  it("allows the first swap (drop an Active goal, activate another)", () => {
    assert.equal(checkSwapLimit(input({ monthEvents: [ev("a", "active", "dropped", 10)] })), null);
  });
  it("refuses a second swap in the same month", () => {
    const monthEvents = [
      ev("a", "active", "dropped", 50),
      ev("b", "parked", "active", 40),
      ev("c", "active", "dropped", 5),
    ];
    assert.match(checkSwapLimit(input({ monthEvents }))!, /already used this month's swap/);
  });
  it("does not count Done goals or drops from Parked as swaps", () => {
    const monthEvents = [
      ev("a", "active", "done", 50),
      ev("b", "parked", "active", 40),
      ev("c", "parked", "dropped", 5),
    ];
    assert.equal(checkSwapLimit(input({ monthEvents })), null);
  });
  it("counts swaps in time order", () => {
    assert.deepEqual(
      countSwaps([ev("b", "parked", "active", 1), ev("a", "active", "dropped", 2)]),
      { used: 1, openDrops: 0 },
    );
  });
});

describe("rule 4: required fields", () => {
  it("Active needs a deadline, next action and its day and time", () => {
    const goal = parkedGoal({ deadline: null, nextAction: " ", nextActionAt: null });
    assert.equal(
      checkRequiredFields(input({ goal })),
      "To activate this goal, add a deadline, a next action and a day and time for the next action.",
    );
  });
  it("habit goals may be Active without a deadline", () => {
    assert.equal(checkRequiredFields(input({ goal: parkedGoal({ trackingType: "habit", deadline: null }) })), null);
  });
  it("deadline must be after the start date (today)", () => {
    const goal = parkedGoal({ deadline: new Date("2026-12-08T00:00:00Z") });
    assert.match(checkRequiredFields(input({ goal }))!, /deadline must be after today/);
  });
  it("Done and Dropped need a close note", () => {
    assert.match(checkRequiredFields(input({ to: "done" }))!, /close note .* Done/);
    assert.match(checkRequiredFields(input({ to: "dropped" }))!, /close note .* Dropped/);
    assert.equal(checkRequiredFields(input({ to: "dropped", goal: parkedGoal({ closeNote: "Not my priority" }) })), null);
  });
});

describe("checkStatusChange", () => {
  it("allows a valid activation", () => {
    assert.equal(checkStatusChange(input()), null);
  });
  it("refuses a no-op change", () => {
    assert.match(checkStatusChange(input({ to: "parked" }))!, /already Parked/);
  });
  it("reports the cap before the cooling-off", () => {
    const msg = checkStatusChange(input({ otherActiveCount: 3, goal: parkedGoal({ parkedAt: NOW }) }));
    assert.match(msg!, /3 Active goals/);
  });
});

describe("starter waiver: the first 3 goals skip the cooling-off", () => {
  const fresh = parkedGoal({ parkedAt: hoursAgo(1) });
  it("lets the 1st, 2nd and 3rd goal ever activated skip the wait", () => {
    for (const n of [0, 1, 2]) {
      assert.equal(checkCoolingOff(input({ goal: fresh, everActivatedCount: n, wasEverActive: false })), null);
    }
  });
  it("applies the wait from the 4th goal on", () => {
    assert.match(checkCoolingOff(input({ goal: fresh, everActivatedCount: 3, wasEverActive: false }))!, /in 47 hours/);
  });
  it("applies the wait to a goal that was Active before and was parked again", () => {
    assert.match(checkCoolingOff(input({ goal: fresh, everActivatedCount: 0, wasEverActive: true }))!, /in 47 hours/);
  });
  it("does not lift the 3-goal cap", () => {
    assert.match(checkStatusChange(input({ goal: fresh, otherActiveCount: 3, everActivatedCount: 0, wasEverActive: false }))!, /3 Active goals/);
  });
  it("reports hours left as 0 for starter goals", () => {
    assert.equal(hoursUntilActivatable(hoursAgo(1), NOW, true), 0);
    assert.equal(hoursUntilActivatable(hoursAgo(1), NOW, false), 47);
  });
});
