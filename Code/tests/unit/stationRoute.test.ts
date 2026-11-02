// Travel time tool tests: connections on one line match the stored COYPU runs, connections over several lines change at shared stations
import { describe, expect, it } from "vitest";
import type { CompiledNetwork, NetworkLine } from "../../src/core/model/types.ts";
import { defaultScenarioState, resolveLines } from "../../src/core/scenarioResolver.ts";
import type { ScenarioState } from "../../src/core/scenarioResolver.ts";
import { findStationRoute, rideSeconds } from "../../src/core/stationRoute.ts";
import type { StationRoute } from "../../src/core/stationRoute.ts";
import { compileSources, loadFixtureSource, loadSyntheticSources } from "./helpers.ts";

const fixture = compileSources([await loadFixtureSource()]);
const synthetic = compileSources(await loadSyntheticSources());
const bothDirections: ScenarioState = { ...defaultScenarioState, direction: "both" };
const stationId = (network: CompiledNetwork, name: string) => network.stations.find((station) => station.name === name)?.stationId as string;

// Connection of a scenario state between two stations, failing the test when there is none
function routeOf(network: CompiledNetwork, state: ScenarioState, from: string, to: string): StationRoute {
  const result = findStationRoute(resolveLines(network.lines, state, "regional"), from, to, state.metric);
  if (result.kind !== "route") throw new Error(`no route: ${result.kind}`);
  return result.route;
}

describe("travel time between two stations on one line", () => {
  const line = fixture.lines[0] as NetworkLine;
  const scenarioOf = (direction: "forward" | "reverse") => resolveLines([line], bothDirections, "regional")[0]?.scenarios[direction];

  it("equals the stored origin to destination times of the run in either direction", () => {
    const forward = routeOf(fixture, bothDirections, stationId(fixture, "Neratovice"), stationId(fixture, "Kralupy nad Vltavou"));
    expect(forward.rides).toHaveLength(1);
    expect(forward.scheduledS).toBe(scenarioOf("forward")?.scheduledOriginDestS);
    expect(forward.rawS).toBeCloseTo(scenarioOf("forward")?.rawOriginDestS as number, 6);
    const reverse = routeOf(fixture, bothDirections, stationId(fixture, "Kralupy nad Vltavou"), stationId(fixture, "Neratovice"));
    expect(reverse.rides[0]?.scenario.direction).toBe("reverse");
    expect(reverse.scheduledS).toBe(scenarioOf("reverse")?.scheduledOriginDestS);
  });

  it("adds the legs and the timetable dwells between two intermediate stations and reports length and highest speed", () => {
    const route = routeOf(fixture, bothDirections, stationId(fixture, "Chlumín"), stationId(fixture, "Chvatěruby"));
    const scenario = scenarioOf("forward");
    if (!scenario) throw new Error("forward run missing");
    expect(route.scheduledS).toBe(rideSeconds(scenario, 1, 4, "scheduled"));
    expect(route.scheduledS).toBe(sumOf([scenario.legs[1], scenario.legs[2], scenario.legs[3]].map((leg) => leg?.scheduledRunS ?? 0)) + (scenario.legs[1]?.scheduledDwellAtToS ?? 0) + (scenario.legs[2]?.scheduledDwellAtToS ?? 0));
    expect((route.scheduledS as number) % 30).toBe(0);
    expect(route.scheduledS as number).toBeGreaterThanOrEqual(route.rawS as number);
    expect(route.rides[0]?.stopCount).toBe(2);
    expect(route.lengthKm).toBeCloseTo(sumOf(scenario.legs.slice(1, 4).map((leg) => leg.lengthKm)), 9);
    expect(route.rides[0]?.maxSpeedKmh).toBe(Math.max(...scenario.legs.slice(1, 4).map((leg) => leg.maxSpeedKmh as number)));
  });

  it("follows the displayed metric and the selected scenario", () => {
    const raw = routeOf(fixture, { ...bothDirections, metric: "raw" }, stationId(fixture, "Neratovice"), stationId(fixture, "Úžice"));
    const expres = routeOf(fixture, { ...bothDirections, uniform: { vehicleClass: "Expres", pattern: "Os", tier: "150" } }, stationId(fixture, "Neratovice"), stationId(fixture, "Úžice"));
    expect(raw.rides[0]?.scenario.vehicleKey).toBe("BEMU");
    expect(expres.rides[0]?.scenario.vehicleKey).toBe("Expres");
  });

  it("explains a station the stopping pattern does not serve, an unknown connection and identical stations", () => {
    const resolvedEx = resolveLines(fixture.lines, { ...bothDirections, uniform: { vehicleClass: "BEMU", pattern: "Ex", tier: "150" } }, "regional");
    expect(findStationRoute(resolvedEx, stationId(fixture, "Chlumín"), stationId(fixture, "Neratovice"), "scheduled")).toEqual({ kind: "notServed", stationId: stationId(fixture, "Chlumín") });
    const resolved = resolveLines(fixture.lines, bothDirections, "regional");
    expect(findStationRoute(resolved, stationId(fixture, "Neratovice"), stationId(fixture, "Neratovice"), "scheduled")).toEqual({ kind: "same" });
    const forwardOnly = resolveLines(fixture.lines, { ...bothDirections, source: "classical" }, "regional");
    expect(findStationRoute(forwardOnly, stationId(fixture, "Kralupy nad Vltavou"), stationId(fixture, "Neratovice"), "scheduled").kind).toBe("noRoute");
  });
});

describe("travel time between stations on different lines", () => {
  // Two lines sharing one station, with a station of each that the other line does not serve
  function crossing(): { from: string; to: string; shared: string } {
    for (const first of synthetic.lines) {
      for (const second of synthetic.lines) {
        if (first === second) continue;
        const firstStations = new Set(first.stops.map((stop) => stop.stationId));
        const shared = second.stops.find((stop) => firstStations.has(stop.stationId))?.stationId;
        if (!shared) continue;
        const secondStations = new Set(second.stops.map((stop) => stop.stationId));
        const from = first.stops.find((stop) => !secondStations.has(stop.stationId) && stop.stationId !== shared)?.stationId;
        const to = second.stops.find((stop) => !firstStations.has(stop.stationId) && stop.stationId !== shared)?.stationId;
        if (from && to) return { from, to, shared };
      }
    }
    throw new Error("no crossing lines in the synthetic network");
  }

  it("changes lines at a shared station, and the times of the rides add up to the total", () => {
    const { from, to } = crossing();
    const route = routeOf(synthetic, bothDirections, from, to);
    expect(route.rides.length).toBeGreaterThanOrEqual(2);
    expect(route.rides[0]?.fromStationId).toBe(from);
    expect(route.rides[route.rides.length - 1]?.toStationId).toBe(to);
    route.rides.slice(1).forEach((ride, index) => expect(ride.fromStationId).toBe(route.rides[index]?.toStationId));
    expect(route.scheduledS).toBe(sumOf(route.rides.map((ride) => ride.scheduledS as number)));
    expect(route.rawS).toBeCloseTo(sumOf(route.rides.map((ride) => ride.rawS as number)), 6);
    expect(new Set(route.rides.map((ride) => ride.line.lineId)).size).toBe(route.rides.length);
  });

  it("is never slower than riding any single line between the two stations", () => {
    const resolved = resolveLines(synthetic.lines, bothDirections, "regional");
    for (const entry of resolved.slice(0, 6)) {
      const scenario = entry.scenarios.forward;
      if (!scenario || scenario.legs.length < 3) continue;
      const stationOf = new Map(entry.line.stops.map((stop) => [stop.stopId, stop.stationId]));
      const from = stationOf.get(scenario.legs[0]?.fromStopId as string) as string;
      const to = stationOf.get(scenario.legs[scenario.legs.length - 1]?.toStopId as string) as string;
      const route = routeOf(synthetic, bothDirections, from, to);
      expect(route.scheduledS as number).toBeLessThanOrEqual(scenario.scheduledOriginDestS as number);
    }
  });
});

// Sum of a list of numbers
function sumOf(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
