// Parity tests: Karto shows exactly the travel times and speeds COYPU shows for the fixture, from the scenario matrix and from the classical simulation
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TravelScenario } from "../../src/core/model/types.ts";
import { formatDuration, roundHalfEven } from "../../src/core/travelTimes.ts";
import { readCoypuArchive } from "../../src/host/coypuReader.ts";
import { fixturePath, loadFixtureSource, referencePath } from "./helpers.ts";

interface Reference {
  matrix: Array<{ key: string; status: string; rawOriginDest: string | null; scheduledOriginDest: string | null; rawLegs: Array<string | null>; scheduledLegs: Array<string | null>; scheduledDwells: Array<string | null>; isRelaxed: boolean; maxSpeeds: Array<string | null> }>;
  classical: Array<{ vehicleIndex: number; total: string | null; originDest: string | null; scheduledOriginDest: string | null; legs: Array<{ label: string; travelTime: string | null }>; scheduledLegs: Array<string | null>; scheduledDwells: Array<string | null>; maxSpeeds: Array<string | null> }>;
}

const reference = JSON.parse(readFileSync(referencePath, "utf8")) as Reference;
const source = await loadFixtureSource();
const shown = (seconds: number | null) => (seconds === null ? null : formatDuration(seconds));
const shownSpeed = (speedKmh: number | null) => (speedKmh === null ? null : String(roundHalfEven(speedKmh)));
const shownDwells = (scenario: TravelScenario) => scenario.legs.slice(0, -1).map((leg) => shown(leg.scheduledDwellAtToS));

describe("scenario matrix parity", () => {
  it("covers every matrix cell COYPU computed", () => {
    expect(source.scenarios.filter((scenario) => scenario.source === "matrix")).toHaveLength(reference.matrix.length);
    expect(source.isPrecise).toBe(true);
  });

  it("shows the raw and scheduled origin to destination, leg and dwell times exactly like the COYPU matrix panel", () => {
    for (const cell of reference.matrix) {
      const [tier, vehicleIndex, pattern, direction] = cell.key.split("|");
      const scenario = source.scenarios.find((candidate) => candidate.source === "matrix" && candidate.tier === tier && candidate.vehicleIndex === Number(vehicleIndex) && candidate.pattern === pattern && candidate.direction === direction) as TravelScenario;
      expect(scenario, cell.key).toBeDefined();
      expect(scenario.status).toBe(cell.status);
      if (cell.status !== "ok") continue;
      expect(shown(scenario.rawOriginDestS), cell.key).toBe(cell.rawOriginDest);
      expect(shown(scenario.scheduledOriginDestS), cell.key).toBe(cell.scheduledOriginDest);
      expect(scenario.legs.map((leg) => shown(leg.rawRunS)), cell.key).toEqual(cell.rawLegs);
      expect(scenario.legs.map((leg) => shown(leg.scheduledRunS)), cell.key).toEqual(cell.scheduledLegs);
      expect(shownDwells(scenario), cell.key).toEqual(cell.scheduledDwells);
      expect(scenario.isLegRoundingRelaxed, cell.key).toBe(cell.isRelaxed);
      expect(scenario.legs.map((leg) => shownSpeed(leg.maxSpeedKmh)), cell.key).toEqual(cell.maxSpeeds);
    }
  });

  it("reproduces the scheduled values and highest speeds COYPU stored in the dataset", async () => {
    const result = await readCoypuArchive(fixturePath);
    if (result.kind !== "ok") throw new Error("fixture unreadable");
    const tenths = (value: number | null | undefined) => (value === null || value === undefined ? null : Math.round(value * 10) / 10);
    for (const stored of result.dataset.travelTimes.scenarios.filter((scenario) => scenario.status === "ok")) {
      const scenario = source.scenarios.find((candidate) => candidate.source === "matrix" && candidate.tier === stored.profileKey && candidate.vehicleIndex === stored.vehicleIndex && candidate.pattern === stored.patternKey && candidate.direction === stored.direction) as TravelScenario;
      expect(tenths(scenario.scheduledOriginDestS)).toBe(stored.scheduledOriginDestS);
      expect(scenario.isLegRoundingRelaxed).toBe(stored.isLegRoundingRelaxed ?? false);
      expect(scenario.legs.map((leg) => tenths(leg.scheduledRunS))).toEqual(stored.sections.map((section) => section.scheduledRunS));
      expect(scenario.legs.map((leg) => tenths(leg.scheduledDwellAtToS))).toEqual(stored.sections.map((section) => section.scheduledDwellAtToS ?? null));
      expect(scenario.legs.map((leg) => tenths(leg.maxSpeedKmh))).toEqual(stored.sections.map((section) => section.maxSpeedKmh ?? null));
      scenario.legs.forEach((leg) => expect(leg.scheduledRunS ?? 0).toBeGreaterThanOrEqual(leg.rawRunS ?? 0));
    }
  });
});

describe("classical simulation parity", () => {
  it("shows total, origin to destination, scheduled and inter-station times and the highest speeds exactly like the COYPU track statistics", () => {
    const runs = source.scenarios.filter((scenario) => scenario.source === "classical");
    expect(runs).toHaveLength(reference.classical.length);
    for (const expected of reference.classical) {
      const run = runs.find((candidate) => candidate.vehicleIndex === expected.vehicleIndex) as TravelScenario;
      expect(run.status).toBe("ok");
      expect(shown(run.rawTotalRunS)).toBe(expected.total);
      expect(shown(run.rawOriginDestS)).toBe(expected.originDest);
      expect(shown(run.scheduledOriginDestS)).toBe(expected.scheduledOriginDest);
      expect(run.legs.map((leg) => shown(leg.rawRunS))).toEqual(expected.legs.map((leg) => leg.travelTime));
      expect(run.legs.map((leg) => shown(leg.scheduledRunS))).toEqual(expected.scheduledLegs);
      expect(shownDwells(run)).toEqual(expected.scheduledDwells);
      expect(run.legs.map((leg) => shownSpeed(leg.maxSpeedKmh))).toEqual(expected.maxSpeeds);
      const names = new Map(source.stops.map((stop) => [stop.stopId, stop.stopName]));
      expect(run.legs.map((leg) => `${names.get(leg.fromStopId)} → ${names.get(leg.toStopId)}`)).toEqual(expected.legs.map((leg) => leg.label));
    }
  });

  it("reports the tier, pattern and direction the classical run was simulated with", () => {
    const run = source.scenarios.find((scenario) => scenario.source === "classical") as TravelScenario;
    expect(run.tier).toBe("150");
    expect(run.pattern).toBe("Os");
    expect(run.direction).toBe("forward");
    expect(source.classical).toEqual({ runCount: 2, tier: "150", pattern: "Os", direction: "forward" });
  });
});
