// Scheduled time rounding: every leg, dwell and origin to destination time a whole rounding step and never below the raw run, matching the COYPU rules on line 110 where Os runs need every rule
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legMaxSpeedKmh, normalizeScheduleSettings, quantizeSeconds, scheduleDwellSteps, scheduleLegs } from "../../src/host/coypuRules.ts";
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
const scheduledOf = (cell: ScheduleFixture["cells"][number]) => scheduleLegs(cell.sections, cell.patternKey, fixture.scheduleSettings) as ScheduledTimes;

// Smallest difference between the scheduled and the raw time over every stretch from a departure to a later arrival
function worstStretchS(sections: ScheduleFixture["cells"][number]["sections"], scheduled: ScheduledTimes): number {
  let worst = Infinity;
  for (let first = 0; first < sections.length; first += 1) {
    let differenceS = 0;
    for (let last = first; last < sections.length; last += 1) {
      differenceS += (scheduled.scheduledLegsS[last] as number) - (sections[last] as { rawRunS: number }).rawRunS;
      worst = Math.min(worst, differenceS);
      if (last < sections.length - 1) differenceS += (scheduled.scheduledDwellsS[last] as number) - (sections[last] as { dwellAtToS: number }).dwellAtToS;
    }
  }
  return worst;
}

// The run with its margins rounded once, before any raise
function onceRoundedS(cell: ScheduleFixture["cells"][number]): number {
  const settings = normalizeScheduleSettings(fixture.scheduleSettings);
  const margin = settings.recoveryMargins[cell.patternKey] as { percent: number; minutesPer100Km: number; fixedMinutes: number };
  const dwellS = sum(cell.sections.slice(0, -1).map((section) => section.dwellAtToS));
  const unroundedS = sum(cell.sections.map((section) => section.rawRunS)) * (1 + margin.percent / 100) + 60 * ((margin.minutesPer100Km * sum(cell.sections.map((section) => section.lengthKm))) / 100 + margin.fixedMinutes) + dwellS;
  return quantizeSeconds(unroundedS, stepS, settings.roundingMode);
}

describe("scheduled times of line 110 Kralupy – Louny", () => {
  it("match the values COYPU computes for every scenario matrix cell", () => {
    expect(fixture.cells.length).toBe(48);
    for (const cell of fixture.cells) expect(scheduledOf(cell), cell.key).toEqual(cell.expected);
  });

  it("keep every leg, dwell and origin to destination time on the 30 s step, also for the Os runs with 15 s dwells", () => {
    for (const cell of fixture.cells) {
      const scheduled = scheduledOf(cell);
      expect([...scheduled.scheduledLegsS, ...scheduled.scheduledDwellsS, scheduled.scheduledOriginDestS as number].every(isWholeStep), cell.key).toBe(true);
      expect(sum(scheduled.scheduledLegsS) + sum(scheduled.scheduledDwellsS), cell.key).toBeCloseTo(scheduled.scheduledOriginDestS as number, 9);
      expect(scheduled.scheduledDwellsS).toHaveLength(cell.sections.length - 1);
    }
  });

  it("never schedule a leg, a stretch of legs with their dwells or the whole run below its raw time", () => {
    for (const cell of fixture.cells) expect(worstStretchS(cell.sections, scheduledOf(cell)), cell.key).toBeGreaterThanOrEqual(-1e-9);
  });

  it("keep the once rounded run unless it would leave a leg below its raw time, and raise it by as little as that needs", () => {
    for (const cell of fixture.cells) {
      const scheduled = scheduledOf(cell);
      const raiseS = (scheduled.scheduledOriginDestS as number) - onceRoundedS(cell);
      expect(raiseS, cell.key).toBe(scheduled.isLegRoundingRelaxed ? Math.max(raiseS, stepS) : 0);
      if (cell.patternKey !== "Os") expect(scheduled.isLegRoundingRelaxed, cell.key).toBe(false);
      expect(raiseS, cell.key).toBeLessThanOrEqual(2 * stepS);
    }
    expect(fixture.cells.filter((cell) => cell.expected.isLegRoundingRelaxed).length).toBe(8);
  });
});

describe("rounding rules", () => {
  it("rounds every leg up and a dwell down only where the next leg still covers the stretch", () => {
    expect(scheduleDwellSteps([95, 61, 100], [15, 15], 30)).toEqual({ legSteps: [4, 3, 4], dwellSteps: [0, 0] });
    expect(scheduleDwellSteps([90, 60, 100], [15, 15], 30)).toEqual({ legSteps: [3, 2, 4], dwellSteps: [1, 0] });
    expect(scheduleDwellSteps([95, 61], [45], 30)).toEqual({ legSteps: [4, 3], dwellSteps: [1] });
    expect(scheduleDwellSteps([90, 60], [45], 30)).toEqual({ legSteps: [3, 2], dwellSteps: [2] });
    expect(scheduleDwellSteps([100], [], 30)).toEqual({ legSteps: [4], dwellSteps: [] });
  });

  it("raises a run whose margins round below its raw time", () => {
    const scheduled = scheduleLegs([{ rawRunS: 100, dwellAtToS: 0, lengthKm: 1 }], "Os", { recoveryMargins: { Os: { percent: 4, minutesPer100Km: 0, fixedMinutes: 0 } }, roundingStepMin: 0.5, roundingMode: "nearest" }) as ScheduledTimes;
    expect(scheduled.scheduledOriginDestS).toBe(120);
    expect(scheduled.isLegRoundingRelaxed).toBe(true);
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
