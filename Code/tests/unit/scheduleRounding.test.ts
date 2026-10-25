// Scheduled time rounding: every leg, dwell and origin to destination time a whole rounding step, matching the COYPU rules on line 110 where Os runs need every rule
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { distributeDwellSteps, legMaxSpeedKmh, legMinimumSteps, scheduleLegs } from "../../src/host/coypuRules.ts";
import type { ScheduledTimes } from "../../src/host/coypuRules.ts";
import { scheduleFixturePath } from "./helpers.ts";

interface ScheduleFixture {
  scheduleSettings: { roundingStepMin: number };
  cells: Array<{ key: string; patternKey: string; sections: Array<{ rawRunS: number; dwellAtToS: number; lengthKm: number }>; expected: ScheduledTimes }>;
}

const fixture = JSON.parse(readFileSync(scheduleFixturePath, "utf8")) as ScheduleFixture;
const stepS = fixture.scheduleSettings.roundingStepMin * 60;
const isWholeStep = (seconds: number) => Math.abs(seconds / stepS - Math.round(seconds / stepS)) < 1e-9;
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe("scheduled times of line 110 Kralupy – Louny", () => {
  it("match the values COYPU computes for every scenario matrix cell", () => {
    expect(fixture.cells.length).toBe(48);
    for (const cell of fixture.cells) expect(scheduleLegs(cell.sections, cell.patternKey, fixture.scheduleSettings), cell.key).toEqual(cell.expected);
  });

  it("keep every leg, dwell and origin to destination time on the 30 s step, also for the Os runs with 15 s dwells", () => {
    for (const cell of fixture.cells) {
      const scheduled = scheduleLegs(cell.sections, cell.patternKey, fixture.scheduleSettings) as ScheduledTimes;
      expect([...scheduled.scheduledLegsS, ...scheduled.scheduledDwellsS, scheduled.scheduledOriginDestS as number].every(isWholeStep), cell.key).toBe(true);
      expect(sum(scheduled.scheduledLegsS) + sum(scheduled.scheduledDwellsS), cell.key).toBeCloseTo(scheduled.scheduledOriginDestS as number, 9);
      expect(scheduled.scheduledDwellsS).toHaveLength(cell.sections.length - 1);
    }
  });

  it("give a leg less than its raw time only when the rounded run cannot round every leg up, and never a whole step less", () => {
    for (const cell of fixture.cells) {
      const scheduled = scheduleLegs(cell.sections, cell.patternKey, fixture.scheduleSettings) as ScheduledTimes;
      const shortLegs = cell.sections.filter((section, index) => (scheduled.scheduledLegsS[index] as number) < section.rawRunS);
      expect(scheduled.isLegRoundingRelaxed, cell.key).toBe(shortLegs.length > 0);
      cell.sections.forEach((section, index) => expect(scheduled.scheduledLegsS[index] as number, cell.key).toBeGreaterThan(section.rawRunS - stepS));
    }
    expect(fixture.cells.filter((cell) => cell.patternKey !== "Os").every((cell) => !cell.expected.isLegRoundingRelaxed)).toBe(true);
  });
});

describe("rounding rules", () => {
  it("rounds the legs up while the steps allow it and drops the cheapest legs to the step below otherwise", () => {
    expect(legMinimumSteps([95, 61, 100], 12, 30)).toEqual([4, 3, 4]);
    expect(legMinimumSteps([95, 61, 100], 11, 30)).toEqual([4, 3, 4]);
    expect(legMinimumSteps([95, 61, 100], 10, 30)).toEqual([4, 2, 4]);
    expect(legMinimumSteps([95, 61, 100], 9, 30)).toEqual([3, 2, 4]);
    expect(legMinimumSteps([95, 61, 100], 8, 30)).toEqual([3, 2, 3]);
    expect(legMinimumSteps([95, 61, 100], 7, 30)).toEqual([0, 0, 0]);
  });

  it("spreads the dwells over the stops by the cumulative dwell and gives the rest of the total to the last stop", () => {
    expect(distributeDwellSteps([15, 15, 15, 15], 2, 30)).toEqual([1, 0, 1, 0]);
    expect(distributeDwellSteps([15, 30, 30, 30], 4, 30)).toEqual([1, 1, 1, 1]);
    expect(distributeDwellSteps([15, 15, 15], 2, 30)).toEqual([1, 0, 1]);
    expect(distributeDwellSteps([45, 60], 4, 30)).toEqual([2, 2]);
    expect(distributeDwellSteps([], 0, 30)).toEqual([]);
  });

  it("takes the highest simulated speed between the samples of the two stops, in both directions", () => {
    const stationsM = [0, 500, 1000, 1500, 2000];
    const speedsMs = [0, 20, 30, 10, 0];
    expect(legMaxSpeedKmh(stationsM, speedsMs, 0, 1)).toBeCloseTo(108, 9);
    expect(legMaxSpeedKmh(stationsM, speedsMs, 1.5, 2)).toBeCloseTo(36, 9);
    expect(legMaxSpeedKmh([...stationsM].reverse(), [...speedsMs].reverse(), 2, 1.5)).toBeCloseTo(36, 9);
    expect(legMaxSpeedKmh(stationsM, speedsMs, 0, 2.5)).toBeNull();
    expect(legMaxSpeedKmh(stationsM, [], 0, 1)).toBeNull();
  });
});
