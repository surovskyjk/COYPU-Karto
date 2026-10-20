// Travel time tests: stored COYPU values pass through unchanged and aggregates add up to the stored totals
import { describe, expect, it } from "vitest";
import { findScenario } from "../../src/core/scenarioResolver.ts";
import { buildSegments, formatRawSeconds, formatScheduledSeconds, formatTravelTime, isBreakStop } from "../../src/core/travelTimes.ts";
import type { NetworkLine, NetworkStation, TravelScenario } from "../../src/core/model/types.ts";
import { compileSources, loadFixtureSource } from "./helpers.ts";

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
      return sum + (leg?.dwellAtToS ?? 0);
    }, 0);
    const scheduledSum = segments.reduce((sum, segment) => sum + (segment.scheduledS ?? 0), 0) + breakDwells;
    expect(scheduledSum).toBeCloseTo(scenario.scheduledOriginDestS ?? 0, 6);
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
  it("shows raw times as m:ss and h:mm:ss", () => {
    expect(formatRawSeconds(217.1)).toBe("3:37");
    expect(formatRawSeconds(59.5)).toBe("1:00");
    expect(formatRawSeconds(3661)).toBe("1:01:01");
  });

  it("shows scheduled times as minutes with the Czech decimal comma", () => {
    expect(formatScheduledSeconds(1110, "cs-CZ")).toBe("18,5");
    expect(formatScheduledSeconds(1080, "cs-CZ")).toBe("18");
    expect(formatScheduledSeconds(229.3, "cs-CZ")).toBe("3,8");
    expect(formatScheduledSeconds(1110, "en")).toBe("18.5");
    expect(formatTravelTime(90, "scheduled", "cs-CZ")).toBe("1,5");
    expect(formatTravelTime(90, "raw", "cs-CZ")).toBe("1:30");
  });
});
