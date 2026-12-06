import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isoDay, parseIsoDay } from "../src/lib/time.js";
import { averageScore, canLogGoal, resolveLogWeek, reviewWeekOf, sumHours } from "../src/services/weeklyLog.js";

const d = parseIsoDay;

describe("reviewWeekOf", () => {
  it("on a Sunday reviews the week that just ended", () => {
    assert.equal(isoDay(reviewWeekOf(d("2026-12-13"))), "2026-12-06");
  });
  it("mid-week reviews the week in progress", () => {
    assert.equal(isoDay(reviewWeekOf(d("2026-12-09"))), "2026-12-06");
    assert.equal(isoDay(reviewWeekOf(d("2026-12-12"))), "2026-12-06");
  });
});

describe("resolveLogWeek", () => {
  const today = d("2026-12-09");
  it("names any date by its week's Sunday", () => {
    assert.deepEqual(resolveLogWeek(d("2026-12-03"), today), { weekOf: d("2026-11-29") });
  });
  it("allows the current week", () => {
    assert.deepEqual(resolveLogWeek(d("2026-12-12"), today), { weekOf: d("2026-12-06") });
  });
  it("refuses a week that hasn't started", () => {
    assert.ok("error" in resolveLogWeek(d("2026-12-13"), today));
  });
});

describe("canLogGoal", () => {
  it("lets Active goals log", () => assert.equal(canLogGoal("active", false), null));
  it("refuses a new entry for a goal that isn't Active", () => {
    assert.match(canLogGoal("parked", false) ?? "", /Active/);
  });
  it("still lets an existing entry be edited after the goal leaves Active", () => {
    assert.equal(canLogGoal("dropped", true), null);
  });
});

describe("totals", () => {
  it("sums hours without float noise", () => assert.equal(sumHours([{ hoursSpent: 0.1 }, { hoursSpent: 0.2 }]), 0.3));
  it("averages scores to one decimal", () => assert.equal(averageScore([{ score: 4 }, { score: 3 }, { score: 3 }]), 3.3));
  it("has no average without entries", () => assert.equal(averageScore([]), null));
});
