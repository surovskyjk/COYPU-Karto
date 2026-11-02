// Fastest connection between two stations over the stored COYPU results of the current scenario: riding lines and changing between them at shared stations
import type { NetworkLine, TimeMetric, TravelLeg, TravelScenario } from "./model/types.ts";
import type { ResolvedLine } from "./scenarioResolver.ts";

// One ride on one line from the station where the connection boards it to the station where it leaves it
export interface RouteRide {
  line: NetworkLine;
  scenario: TravelScenario;
  fromStationId: string;
  toStationId: string;
  fromKm: number;
  toKm: number;
  stopCount: number;
  lengthKm: number;
  rawS: number | null;
  scheduledS: number | null;
  maxSpeedKmh: number | null;
}

export interface StationRoute {
  fromStationId: string;
  toStationId: string;
  rides: RouteRide[];
  rawS: number | null;
  scheduledS: number | null;
  lengthKm: number;
}

export type RouteResult = { kind: "route"; route: StationRoute } | { kind: "same" } | { kind: "notServed"; stationId: string } | { kind: "noRoute" };

// One stored run of one line with the station of every stop it serves, in run order
interface Ride {
  line: NetworkLine;
  scenario: TravelScenario;
  stationIds: string[];
  kms: number[];
}

// A tiny cost per change of line, so that of equally fast connections the one with fewer changes wins
const changePenaltyS = 1e-3;

// Running time of a leg for a metric, null when COYPU has none
function legSeconds(leg: TravelLeg, metric: TimeMetric): number | null {
  return metric === "raw" ? leg.rawRunS : leg.scheduledRunS;
}

// Dwell at the end stop of a leg for a metric, the timetable dwell for timetable times
function dwellSeconds(leg: TravelLeg, metric: TimeMetric): number | null {
  return metric === "raw" ? leg.dwellAtToS : leg.scheduledDwellAtToS ?? leg.dwellAtToS;
}

// Time of riding a stored run from one stop to a later one: the legs and the dwells between them
export function rideSeconds(scenario: TravelScenario, firstStop: number, lastStop: number, metric: TimeMetric): number | null {
  let totalS = 0;
  for (let index = firstStop; index < lastStop; index += 1) {
    const leg = scenario.legs[index] as TravelLeg;
    const runS = legSeconds(leg, metric);
    if (runS === null) return null;
    totalS += runS;
    if (index < lastStop - 1) {
      const dwellS = dwellSeconds(leg, metric);
      if (dwellS === null) return null;
      totalS += dwellS;
    }
  }
  return totalS;
}

// Stored runs of the resolved lines in every direction they have, with the station of each stop
function ridesOf(resolved: readonly ResolvedLine[]): Ride[] {
  const rides: Ride[] = [];
  for (const entry of resolved) {
    const stationOfStop = new Map(entry.line.stops.map((stop) => [stop.stopId, stop.stationId]));
    for (const scenario of [entry.scenarios.forward, entry.scenarios.reverse]) {
      if (!scenario || scenario.legs.length === 0) continue;
      const first = scenario.legs[0] as TravelLeg;
      const stopIds = [first.fromStopId, ...scenario.legs.map((leg) => leg.toStopId)];
      const stationIds = stopIds.map((stopId) => stationOfStop.get(stopId) ?? "");
      if (stationIds.some((stationId) => stationId === "")) continue;
      rides.push({ line: entry.line, scenario, stationIds, kms: [first.fromStationingKm, ...scenario.legs.map((leg) => leg.toStationingKm)] });
    }
  }
  return rides;
}

// Ride part of a connection with both times, length and highest speed of the legs it covers
function rideOf(ride: Ride, boardStop: number, alightStop: number): RouteRide {
  const legs = ride.scenario.legs.slice(boardStop, alightStop);
  return {
    line: ride.line,
    scenario: ride.scenario,
    fromStationId: ride.stationIds[boardStop] as string,
    toStationId: ride.stationIds[alightStop] as string,
    fromKm: ride.kms[boardStop] as number,
    toKm: ride.kms[alightStop] as number,
    stopCount: alightStop - boardStop - 1,
    lengthKm: legs.reduce((sum, leg) => sum + leg.lengthKm, 0),
    rawS: rideSeconds(ride.scenario, boardStop, alightStop, "raw"),
    scheduledS: rideSeconds(ride.scenario, boardStop, alightStop, "scheduled"),
    maxSpeedKmh: legs.some((leg) => leg.maxSpeedKmh === null) ? null : Math.max(...legs.map((leg) => leg.maxSpeedKmh as number)),
  };
}

// Fastest connection for the displayed metric between two stations, riding the resolved lines in both directions and changing lines without a change time
export function findStationRoute(resolved: readonly ResolvedLine[], fromStationId: string, toStationId: string, metric: TimeMetric): RouteResult {
  if (fromStationId === toStationId) return { kind: "same" };
  const rides = ridesOf(resolved);
  const boardings = new Map<string, Array<{ ride: number; stop: number }>>();
  rides.forEach((ride, rideIndex) => ride.stationIds.forEach((stationId, stop) => {
    if (stop < ride.stationIds.length - 1) boardings.set(stationId, [...(boardings.get(stationId) ?? []), { ride: rideIndex, stop }]);
  }));
  const servedStations = new Set(rides.flatMap((ride) => ride.stationIds));
  for (const stationId of [fromStationId, toStationId]) if (!servedStations.has(stationId)) return { kind: "notServed", stationId };

  // State: on a ride, arrived at one of its stops; it remembers where it boarded and the state it changed from
  interface State { ride: number; stop: number; costS: number; boardStop: number; changedFrom: string | null }
  const keyOf = (ride: number, stop: number) => `${ride}:${stop}`;
  const states = new Map<string, State>();
  const done = new Set<string>();
  const relax = (ride: number, stop: number, costS: number, boardStop: number, changedFrom: string | null) => {
    const key = keyOf(ride, stop);
    const known = states.get(key);
    if (!done.has(key) && (!known || costS < known.costS)) states.set(key, { ride, stop, costS, boardStop, changedFrom });
  };
  // Board every ride at a station and arrive at its next stop
  const board = (stationId: string, startS: number, changedFrom: string | null) => {
    for (const { ride, stop } of boardings.get(stationId) ?? []) {
      const runS = legSeconds(rides[ride]?.scenario.legs[stop] as TravelLeg, metric);
      if (runS !== null) relax(ride, stop + 1, startS + runS, stop, changedFrom);
    }
  };
  board(fromStationId, 0, null);
  for (;;) {
    let current: State | null = null;
    for (const [key, state] of states) if (!done.has(key) && (!current || state.costS < current.costS)) current = state;
    if (!current) return { kind: "noRoute" };
    const currentKey = keyOf(current.ride, current.stop);
    done.add(currentKey);
    const ride = rides[current.ride] as Ride;
    const stationId = ride.stationIds[current.stop] as string;
    if (stationId === toStationId) return { kind: "route", route: routeOf(rides, states, current, fromStationId, toStationId) };
    if (current.stop < ride.stationIds.length - 1) {
      const dwellS = dwellSeconds(ride.scenario.legs[current.stop - 1] as TravelLeg, metric);
      const runS = legSeconds(ride.scenario.legs[current.stop] as TravelLeg, metric);
      if (dwellS !== null && runS !== null) relax(current.ride, current.stop + 1, current.costS + dwellS + runS, current.boardStop, current.changedFrom);
    }
    for (const { ride: otherRide, stop } of boardings.get(stationId) ?? []) {
      if (otherRide === current.ride) continue;
      const runS = legSeconds(rides[otherRide]?.scenario.legs[stop] as TravelLeg, metric);
      if (runS !== null) relax(otherRide, stop + 1, current.costS + changePenaltyS + runS, stop, currentKey);
    }
  }
}

// Connection from the arrival state back through the states it changed lines at
function routeOf(rides: readonly Ride[], states: ReadonlyMap<string, { ride: number; stop: number; boardStop: number; changedFrom: string | null }>, arrival: { ride: number; stop: number; boardStop: number; changedFrom: string | null }, fromStationId: string, toStationId: string): StationRoute {
  const parts: RouteRide[] = [];
  let state: typeof arrival | undefined = arrival;
  while (state) {
    parts.unshift(rideOf(rides[state.ride] as Ride, state.boardStop, state.stop));
    state = state.changedFrom ? states.get(state.changedFrom) : undefined;
  }
  const sum = (values: Array<number | null>) => (values.some((value) => value === null) ? null : values.reduce<number>((total, value) => total + (value as number), 0));
  return { fromStationId, toStationId, rides: parts, rawS: sum(parts.map((part) => part.rawS)), scheduledS: sum(parts.map((part) => part.scheduledS)), lengthKm: parts.reduce((total, part) => total + part.lengthKm, 0) };
}
