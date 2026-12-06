import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays, localDay, monthStartInstant, parseIsoDay, weekOf } from "../src/lib/time.js";
import { computeHabit, computeMetric } from "../src/services/computed.js";

const d = parseIsoDay;
const today = d("2026-12-10");

describe("metric goals", () => {
  const base = { startDate: d("2026-12-01"), deadline: d("2026-12-31"), targetValue: 100 };

  it("computes progress, days left and expected", () => {
    const r = computeMetric({ ...base, currentValue: 30 }, today);
    assert.deepEqual(r, { progress: 0.3, daysLeft: 21, expected: 0.3, pace: "on_track" });
  });
  it("caps progress at 1", () => {
    assert.equal(computeMetric({ ...base, currentValue: 250 }, today).progress, 1);
  });
  it("is slipping within 0.15 below expected", () => {
    assert.equal(computeMetric({ ...base, currentValue: 16 }, today).pace, "slipping");
  });
  it("is behind more than 0.15 below expected", () => {
    assert.equal(computeMetric({ ...base, currentValue: 14 }, today).pace, "behind");
  });
  it("is behind with under 7 days left and progress under 0.8, even if ahead of expected", () => {
    const r = computeMetric({ ...base, currentValue: 79 }, d("2026-12-26"));
    assert.equal(r.daysLeft, 5);
    assert.equal(r.pace, "behind");
    assert.equal(computeMetric({ ...base, currentValue: 95 }, d("2026-12-26")).pace, "on_track");
  });
  it("has no pace without dates", () => {
    assert.deepEqual(computeMetric({ currentValue: 5, targetValue: 10, startDate: null, deadline: null }, today), {
      progress: 0.5,
      daysLeft: null,
      expected: null,
      pace: null,
    });
  });
});

describe("habit goals", () => {
  const days = (...offsets: number[]) => offsets.map((o) => addDays(today, -o));

  it("computes completion rate over 14 days against days_per_week x 2", () => {
    // 5 days a week -> 10 planned; 8 check-ins -> 0.8 on track
    const r = computeHabit({ daysPerWeek: 5, checkins: days(0, 1, 2, 3, 5, 6, 8, 9) }, today);
    assert.equal(r.completionRate, 0.8);
    assert.equal(r.pace, "on_track");
    assert.equal(r.last14.length, 14);
    assert.equal(r.last14[13].date, "2026-12-10");
    assert.equal(r.last14[13].done, true);
  });
  it("is slipping from 0.6 and behind under 0.6", () => {
    assert.equal(computeHabit({ daysPerWeek: 5, checkins: days(0, 1, 2, 3, 4, 5) }, today).pace, "slipping");
    assert.equal(computeHabit({ daysPerWeek: 5, checkins: days(0, 1, 2, 3, 4) }, today).pace, "behind");
  });
  it("ignores check-ins older than 14 days for the rate", () => {
    assert.equal(computeHabit({ daysPerWeek: 7, checkins: days(14, 15, 16) }, today).completionRate, 0);
  });
  it("counts a daily streak and doesn't break it for an empty today", () => {
    assert.equal(computeHabit({ daysPerWeek: 7, checkins: days(0, 1, 2) }, today).currentStreak, 3);
    const r = computeHabit({ daysPerWeek: 7, checkins: days(1, 2, 3) }, today);
    assert.equal(r.currentStreak, 3);
    assert.equal(r.doneToday, false);
  });
  it("a missed day ends a 7-day-a-week streak", () => {
    assert.equal(computeHabit({ daysPerWeek: 7, checkins: days(0, 1, 3, 4) }, today).currentStreak, 2);
  });
  it("allows rest days for fewer days a week", () => {
    // 5 days a week: 2 rest days per 7-day block
    const checkins = days(0, 1, 3, 4, 5, /* block 2 */ 7, 8, 10, 11, 12, /* block 3: 3 misses */ 14);
    assert.equal(computeHabit({ daysPerWeek: 5, checkins }, today).currentStreak, 11);
  });
  it("has no streak with no check-ins", () => {
    assert.equal(computeHabit({ daysPerWeek: 3, checkins: [] }, today).currentStreak, 0);
  });
});

describe("time helpers", () => {
  it("uses the owner's calendar day", () => {
    // 20:00 UTC on 9 Dec is 01:30 on 10 Dec in India
    assert.equal(localDay(new Date("2026-12-09T20:00:00Z"), "Asia/Kolkata").toISOString().slice(0, 10), "2026-12-10");
    assert.equal(localDay(new Date("2026-12-09T20:00:00Z"), "UTC").toISOString().slice(0, 10), "2026-12-09");
  });
  it("finds the month start instant in the owner's zone", () => {
    assert.equal(monthStartInstant(new Date("2026-12-10T00:00:00Z"), "Asia/Kolkata").toISOString(), "2026-11-30T18:30:00.000Z");
  });
  it("weeks start on Sunday", () => {
    assert.equal(weekOf(d("2026-12-10")).toISOString().slice(0, 10), "2026-12-06");
    assert.equal(weekOf(d("2026-12-06")).toISOString().slice(0, 10), "2026-12-06");
  });
});
