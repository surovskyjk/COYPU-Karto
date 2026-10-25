// Travel time segments per level of detail built only from the raw and scheduled values computed with the COYPU rules, and their COYPU display format
import type { DirectionKey, LineStop, LodLevel, NetworkLine, NetworkStation, PatternKey, ScenarioSource, TierKey, TimeMetric, TravelScenario } from "./model/types.ts";

export interface TimedSegment {
  lineId: string;
  direction: DirectionKey;
  fromStopId: string;
  toStopId: string;
  fromStationId: string;
  toStationId: string;
  fromKm: number;
  toKm: number;
  lengthKm: number;
  rawS: number | null;
  scheduledS: number | null;
  legCount: number;
  isWholeScenario: boolean;
  isRelaxed: boolean;
  maxSpeedKmh: number | null;
  source: ScenarioSource;
  tier: TierKey;
  pattern: PatternKey;
  vehicleName: string;
}

// True when a stop splits travel time segments at the given level of detail
export function isBreakStop(lod: LodLevel, lineStop: LineStop, station: NetworkStation | undefined): boolean {
  if (lod === 3) return true;
  const hubRank = station?.hubRank ?? 0;
  if (lod === 2) return lineStop.stopInSp || lineStop.stopInEx || hubRank >= 2;
  return hubRank >= 2;
}

// Ordered stop ids served by a scenario, taken from its stored legs
export function scenarioStopIds(scenario: TravelScenario): string[] {
  if (scenario.legs.length === 0) return [];
  return [(scenario.legs[0] as TravelScenario["legs"][number]).fromStopId, ...scenario.legs.map((leg) => leg.toStopId)];
}

// Add a stored value to an accumulator, any missing value makes the whole sum unavailable
function addStored(total: number | null, value: number | null): number | null {
  return total === null || value === null ? null : total + value;
}

// Highest of two stored speeds, any missing value makes the maximum unavailable
function maxStored(maximum: number | null, value: number | null): number | null {
  return maximum === null || value === null ? null : Math.max(maximum, value);
}

// Segments between consecutive break stops of a scenario: legs summed with the dwells between them, the scheduled dwells for the timetable time
export function buildSegments(line: NetworkLine, scenario: TravelScenario, lod: LodLevel, stationsById: ReadonlyMap<string, NetworkStation>): TimedSegment[] {
  const stopsById = new Map(line.stops.map((stop) => [stop.stopId, stop]));
  const segments: TimedSegment[] = [];
  const legs = scenario.legs;
  let startIndex = 0;
  let rawS: number | null = 0;
  let scheduledS: number | null = 0;
  let maxSpeedKmh: number | null = 0;
  let lengthKm = 0;
  for (let index = 0; index < legs.length; index += 1) {
    const leg = legs[index] as TravelScenario["legs"][number];
    rawS = addStored(rawS, leg.rawRunS);
    scheduledS = addStored(scheduledS, leg.scheduledRunS);
    maxSpeedKmh = maxStored(maxSpeedKmh, leg.maxSpeedKmh);
    lengthKm += leg.lengthKm;
    const toStop = stopsById.get(leg.toStopId);
    const isLast = index === legs.length - 1;
    const splits = isLast || (toStop !== undefined && isBreakStop(lod, toStop, stationsById.get(toStop.stationId)));
    if (!splits) {
      rawS = addStored(rawS, leg.dwellAtToS);
      scheduledS = addStored(scheduledS, leg.scheduledDwellAtToS ?? leg.dwellAtToS);
      continue;
    }
    const firstLeg = legs[startIndex] as TravelScenario["legs"][number];
    const fromStop = stopsById.get(firstLeg.fromStopId);
    const isWholeScenario = startIndex === 0 && isLast && legs.length > 1;
    segments.push({
      lineId: line.lineId,
      direction: scenario.direction,
      fromStopId: firstLeg.fromStopId,
      toStopId: leg.toStopId,
      fromStationId: fromStop?.stationId ?? "",
      toStationId: toStop?.stationId ?? "",
      fromKm: firstLeg.fromStationingKm,
      toKm: leg.toStationingKm,
      lengthKm,
      rawS: isWholeScenario && scenario.rawOriginDestS !== null ? scenario.rawOriginDestS : rawS,
      scheduledS: isWholeScenario && scenario.scheduledOriginDestS !== null ? scenario.scheduledOriginDestS : scheduledS,
      legCount: index - startIndex + 1,
      isWholeScenario,
      isRelaxed: scenario.isLegRoundingRelaxed && !isWholeScenario,
      maxSpeedKmh,
      source: scenario.source,
      tier: scenario.tier,
      pattern: scenario.pattern,
      vehicleName: scenario.vehicleName,
    });
    startIndex = index + 1;
    rawS = 0;
    scheduledS = 0;
    maxSpeedKmh = 0;
    lengthKm = 0;
  }
  return segments;
}

// Stored value of a segment for the displayed metric
export function segmentSeconds(segment: TimedSegment, metric: TimeMetric): number | null {
  return metric === "raw" ? segment.rawS : segment.scheduledS;
}

// Duration exactly as COYPU shows it (batch_metrics.formatDuration): minutes padded to two digits, seconds cut off, no hours
export function formatDuration(seconds: number): string {
  const value = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const secondsPart = value % 60;
  const minutes = Math.round((value - secondsPart) / 60);
  return `${String(minutes).padStart(2, "0")}:${String(Math.trunc(secondsPart)).padStart(2, "0")}`;
}

// Display text of a stored time, the same MM:SS format for theoretical and timetable times like COYPU
export function formatTravelTime(seconds: number): string {
  return formatDuration(seconds);
}

// Whole number rounded half to even, like Python's format with no decimals that COYPU shows speeds and dwells with
export function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const difference = value - floor;
  return difference > 0.5 ? floor + 1 : difference < 0.5 ? floor : floor % 2 === 0 ? floor : floor + 1;
}

// Commercial speed in km/h of a segment for the displayed metric, null without a stored time
export function commercialSpeedKmh(segment: TimedSegment, metric: TimeMetric): number | null {
  const seconds = segmentSeconds(segment, metric);
  if (seconds === null || seconds <= 0) return null;
  return segment.lengthKm / (seconds / 3600);
}
