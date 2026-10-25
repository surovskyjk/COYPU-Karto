// Travel time tests: COYPU values pass through unchanged, aggregates add up to the totals on the rounding step and times read like in COYPU
import { describe, expect, it } from "vitest";
import { findScenario } from "../../src/core/scenarioResolver.ts";
import { buildSegments, formatDuration, formatTravelTime, isBreakStop } from "../../src/core/travelTimes.ts";
import type { NetworkLine, NetworkStation, TravelScenario } from "../../src/core/model/types.ts";
import { readCoypuArchive } from "../../src/host/coypuReader.ts";
import { loadVehicleAliases } from "../../src/host/config.ts";
import { buildLineSource } from "../../src/host/lineSource.ts";
import { compileSources, fixturePath, loadFixtureSource } from "./helpers.ts";

const network = compileSources([await loadFixtureSource()]);
const line = network.lines[0] as NetworkLine;
const stationsById = new Map(network.stations.map((station) => [station.stationId, station]));

// Stored scenario of the fixture line for one assignment
function scenarioFor(vehicleClass: "RS1" | "BEMU" | "Expres", pattern: "Os" | "Sp" | "Ex", direction: "forward" | "reverse"): TravelScenario {
  const scenario = findScenario(line, { vehicleClass, pattern, tier: "150" }, direction);
  if (!scenario) throw new Error("scenario missing from fixture");
  return scenario;
}

describe("buildSegments", () => {
  it("uses the stored legs unchanged at LOD 3", () => {
    const scenario = scenarioFor("BEMU", "Os", "forward");
    const segments = buildSegments(line, scenario, 3, stationsById);
    expect(segments).toHaveLength(scenario.legs.length);
    segments.forEach((segment, index) => {
      const leg = scenario.legs[index] as TravelScenario["legs"][number];
      expect(segment.rawS).toBe(leg.rawRunS);
      expect(segment.scheduledS).toBe(leg.scheduledRunS);
      expect(segment.fromStopId).toBe(leg.fromStopId);
      expect(segment.toStopId).toBe(leg.toStopId);
    });
  });

  it("takes the stored origin to destination totals when one segment spans the whole scenario", () => {
    for (const direction of ["forward", "reverse"] as const) {
      const scenario = scenarioFor("RS1", "Os", direction);
      const segments = buildSegments(line, scenario, 1, stationsById);
      expect(segments).toHaveLength(1);
      expect(segments[0]?.scheduledS).toBe(scenario.scheduledOriginDestS);
      expect(segments[0]?.rawS).toBe(scenario.rawOriginDestS);
    }
  });

  it("sums stored legs and intermediate dwells so LOD 2 segments add up to the stored scheduled total", () => {
    const scenario = scenarioFor("BEMU", "Os", "forward");
    const segments = buildSegments(line, scenario, 2, stationsById);
    expect(segments.length).toBeGreaterThan(1);
    const breakDwells = segments.slice(0, -1).reduce((sum, segment) => {
      const leg = scenario.legs.find((candidate) => candidate.toStopId === segment.toStopId);
      return sum + (leg?.scheduledDwellAtToS ?? 0);
    }, 0);
    const scheduledSum = segments.reduce((sum, segment) => sum + (segment.scheduledS ?? 0), 0) + breakDwells;
    expect(scheduledSum).toBeCloseTo(scenario.scheduledOriginDestS ?? 0, 6);
  });

  it("adds the scheduled dwells between legs, so stops dwelling 15 s keep merged timetable times on the 30 s step", () => {
    const scenario = scenarioFor("BEMU", "Os", "forward");
    const shortDwells = { ...scenario, legs: scenario.legs.map((leg, index) => ({ ...leg, dwellAtToS: 15, scheduledDwellAtToS: index === scenario.legs.length - 1 ? null : index % 2 === 0 ? 30 : 0 })) };
    const segments = buildSegments(line, { ...shortDwells, scheduledOriginDestS: null, rawOriginDestS: null }, 1, stationsById);
    const legSum = scenario.legs.reduce((sum, leg) => sum + (leg.scheduledRunS ?? 0), 0);
    const dwellSum = shortDwells.legs.slice(0, -1).reduce((sum, leg) => sum + (leg.scheduledDwellAtToS ?? 0), 0);
    expect(segments[0]?.scheduledS).toBeCloseTo(legSum + dwellSum, 9);
    expect((segments[0]?.scheduledS ?? 0) % 30).toBeCloseTo(0, 9);
    expect(segments[0]?.rawS).toBeCloseTo(scenario.legs.reduce((sum, leg) => sum + (leg.rawRunS ?? 0), 0) + 15 * (scenario.legs.length - 1), 9);
  });

  it("gives a segment the highest speed of the legs it spans, and none when a leg has none", () => {
    const scenario = scenarioFor("BEMU", "Os", "forward");
    const speeds = { ...scenario, legs: scenario.legs.map((leg, index) => ({ ...leg, maxSpeedKmh: 80 + index * 7.4 })) };
    const detailed = buildSegments(line, speeds, 3, stationsById);
    expect(detailed.map((segment) => segment.maxSpeedKmh)).toEqual(speeds.legs.map((leg) => leg.maxSpeedKmh));
    expect(buildSegments(line, speeds, 1, stationsById)[0]?.maxSpeedKmh).toBeCloseTo(80 + (scenario.legs.length - 1) * 7.4, 9);
    const partial = { ...speeds, legs: speeds.legs.map((leg, index) => (index === 0 ? { ...leg, maxSpeedKmh: null } : leg)) };
    expect(buildSegments(line, partial, 1, stationsById)[0]?.maxSpeedKmh).toBeNull();
  });

  it("reads the highest speed of every leg from the scenario matrix of a COYPU that stores it", async () => {
    const result = await readCoypuArchive(fixturePath);
    if (result.kind !== "ok" || !result.project?.matrixCells) throw new Error("fixture unreadable");
    for (const cell of result.project.matrixCells) cell.sections.forEach((section, index) => (section.maxSpeedKmh = 100 + index + 0.5));
    const source = buildLineSource("kralupyNeratovice092.coypu", result.dataset, loadVehicleAliases(), result.project);
    const matrix = source.scenarios.filter((scenario) => scenario.source === "matrix" && scenario.status === "ok");
    expect(matrix.length).toBeGreaterThan(0);
    for (const scenario of matrix) expect(scenario.legs.map((leg) => leg.maxSpeedKmh)).toEqual(scenario.legs.map((unused, index) => 100 + index + 0.5));
  });

  it("splits LOD 2 segments at Sp and hub stops only", () => {
    const scenario = scenarioFor("BEMU", "Os", "forward");
    const segments = buildSegments(line, scenario, 2, stationsById);
    for (const segment of segments.slice(0, -1)) {
      const stop = line.stops.find((candidate) => candidate.stopId === segment.toStopId);
      expect(stop && isBreakStop(2, stop, stationsById.get(stop.stationId) as NetworkStation)).toBe(true);
    }
  });

  it("makes a segment unavailable when any stored leg value is missing", () => {
    const scenario = scenarioFor("BEMU", "Os", "forward");
    const brokenLegs = scenario.legs.map((leg, index) => (index === 1 ? { ...leg, scheduledRunS: null } : leg));
    const segments = buildSegments(line, { ...scenario, legs: brokenLegs }, 1, stationsById);
    expect(segments[0]?.scheduledS).toBe(scenario.scheduledOriginDestS);
    const detailed = buildSegments(line, { ...scenario, legs: brokenLegs, scheduledOriginDestS: null }, 1, stationsById);
    expect(detailed[0]?.scheduledS).toBeNull();
    expect(detailed[0]?.rawS).not.toBeNull();
  });
});

describe("formatting", () => {
  it("shows every time as MM:SS with whole seconds cut off, exactly like COYPU", () => {
    expect(formatDuration(217.1)).toBe("03:37");
    expect(formatDuration(1057.5)).toBe("17:37");
    expect(formatDuration(1110)).toBe("18:30");
    expect(formatDuration(59.999)).toBe("00:59");
    expect(formatDuration(60)).toBe("01:00");
    expect(formatDuration(3661)).toBe("61:01");
    expect(formatDuration(-5)).toBe("00:00");
    expect(formatTravelTime(229.3)).toBe("03:49");
  });
});
