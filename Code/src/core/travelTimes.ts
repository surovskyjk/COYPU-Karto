// Travel time segments per level of detail built only from the raw and scheduled values stored by COYPU
import type { DirectionKey, LineStop, LodLevel, NetworkLine, NetworkStation, TimeMetric, TravelScenario } from "./model/types.ts";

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

// Segments between consecutive break stops of a scenario, legs and intermediate dwells summed as stored
export function buildSegments(line: NetworkLine, scenario: TravelScenario, lod: LodLevel, stationsById: ReadonlyMap<string, NetworkStation>): TimedSegment[] {
  const stopsById = new Map(line.stops.map((stop) => [stop.stopId, stop]));
  const segments: TimedSegment[] = [];
  const legs = scenario.legs;
  let startIndex = 0;
  let rawS: number | null = 0;
  let scheduledS: number | null = 0;
  let lengthKm = 0;
  for (let index = 0; index < legs.length; index += 1) {
    const leg = legs[index] as TravelScenario["legs"][number];
    rawS = addStored(rawS, leg.rawRunS);
    scheduledS = addStored(scheduledS, leg.scheduledRunS);
    lengthKm += leg.lengthKm;
    const toStop = stopsById.get(leg.toStopId);
    const isLast = index === legs.length - 1;
    const splits = isLast || (toStop !== undefined && isBreakStop(lod, toStop, stationsById.get(toStop.stationId)));
    if (!splits) {
      rawS = addStored(rawS, leg.dwellAtToS);
      scheduledS = addStored(scheduledS, leg.dwellAtToS);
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
    });
    startIndex = index + 1;
    rawS = 0;
    scheduledS = 0;
    lengthKm = 0;
  }
  return segments;
}

// Stored value of a segment for the displayed metric
export function segmentSeconds(segment: TimedSegment, metric: TimeMetric): number | null {
  return metric === "raw" ? segment.rawS : segment.scheduledS;
}

// Raw simulated seconds as m:ss, or h:mm:ss from one hour, rounded to the whole second for display only
export function formatRawSeconds(seconds: number): string {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secondsPart = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${secondsPart}` : `${minutes}:${secondsPart}`;
}

const minuteFormatters = new Map<string, Intl.NumberFormat>();

// Scheduled seconds as minutes with at most one decimal in the locale number format
export function formatScheduledSeconds(seconds: number, locale: string): string {
  let formatter = minuteFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 0, useGrouping: false });
    minuteFormatters.set(locale, formatter);
  }
  return formatter.format(seconds / 60);
}

// Display text of a stored time for the metric
export function formatTravelTime(seconds: number, metric: TimeMetric, locale: string): string {
  return metric === "raw" ? formatRawSeconds(seconds) : formatScheduledSeconds(seconds, locale);
}

// Commercial speed in km/h of a segment for the displayed metric, null without a stored time
export function commercialSpeedKmh(segment: TimedSegment, metric: TimeMetric): number | null {
  const seconds = segmentSeconds(segment, metric);
  if (seconds === null || seconds <= 0) return null;
  return segment.lengthKm / (seconds / 3600);
}
