// Compact deterministic encoding of a compiled network and basemap for the self-contained HTML export
import type { BasemapFeature, BasemapLayer, BasemapLayerKey, ChainedPolyline, CompiledNetwork, DirectionKey, FileStatus, LineCategory, LineStop, NetworkLine, NetworkStation, PatternKey, ProjectedBasemap, ScheduleSettings, TierKey, TravelScenario, VehicleClass } from "../model/types.ts";

export const codecVersion = 4;

// Category codes of codec versions before 4, which stored the category as an index
const legacyCategoryCodes: LineCategory[] = ["unspecified", "regional", "national"];
const missingValue = -1;

// Delta encode a list of integers
function deltaEncode(values: readonly number[]): number[] {
  const encoded: number[] = [];
  let previous = 0;
  for (const value of values) {
    const rounded = Math.round(value);
    encoded.push(rounded - previous);
    previous = rounded;
  }
  return encoded;
}

// Undo delta encoding
function deltaDecode(values: readonly number[]): number[] {
  const decoded: number[] = [];
  let previous = 0;
  for (const value of values) {
    previous += value;
    decoded.push(previous);
  }
  return decoded;
}

// Polyline as delta encoded x, y and chainage in metres
function encodePolyline(line: ChainedPolyline): [number[], number[], number[]] {
  return [deltaEncode(line.xs), deltaEncode(line.ys), deltaEncode(line.kms.map((km) => km * 1000))];
}

// Decode a polyline back to coordinates and kilometres
function decodePolyline(encoded: [number[], number[], number[]]): ChainedPolyline {
  return { xs: deltaDecode(encoded[0]), ys: deltaDecode(encoded[1]), kms: deltaDecode(encoded[2]).map((metres) => metres / 1000) };
}

// Whole milliseconds of a time, rounded down where rounding would reach the next second, so the seconds COYPU shows stay exact
function millis(value: number | null): number {
  if (value === null || !Number.isFinite(value)) return missingValue;
  const seconds = Math.max(value, 0);
  const rounded = Math.round(seconds * 1000);
  return Math.floor(rounded / 1000) > Math.floor(seconds) ? Math.floor(seconds * 1000) : rounded;
}

// Seconds of an encoded time, tenths in payloads of codec version 1
function timeOf(value: number, scale: number): number | null {
  return value === missingValue ? null : value / scale;
}

type EncodedScenario = [string, string, string, string, string, number, number, number, string, string, string, number[], string?, string?, number?, number?];
type EncodedLine = [string, string, string, string | number, number, string, string, string, string, string, Record<string, [number[], number[], number[]]>, Array<[string, number, number, number, number]>, EncodedScenario[], ScheduleSettings | null, string[], number?, (string | null)?];
type EncodedStation = [string, string, number, number, string, number, number[], number, number];

export interface EncodedNetwork {
  codecVersion: number;
  crs: CompiledNetwork["crs"];
  bbox: CompiledNetwork["bbox"];
  countryBbox?: CompiledNetwork["countryBbox"];
  dataDate: string;
  coypuVersions: string[];
  contentHash: string;
  stations: EncodedStation[];
  lines: EncodedLine[];
}

// Encode a network, keeping only the requested levels of detail
export function encodeNetwork(network: CompiledNetwork, includeLod3: boolean): EncodedNetwork {
  const stationIndex = new Map(network.stations.map((station, index) => [station.stationId, index]));
  const lineIndex = new Map(network.lines.map((line, index) => [line.lineId, index]));
  const lines: EncodedLine[] = network.lines.map((line) => {
    const stopIndex = new Map(line.stops.map((stop, index) => [stop.stopId, index]));
    const geometry: Record<string, [number[], number[], number[]]> = { lod1: encodePolyline(line.geometry.lod1), lod2: encodePolyline(line.geometry.lod2) };
    if (includeLod3) geometry["lod3"] = encodePolyline(line.geometry.lod3);
    const stops = line.stops.map((stop): [string, number, number, number, number] => [stop.stopId, stationIndex.get(stop.stationId) ?? missingValue, Math.round(stop.stationingKm * 1000), Math.round(stop.dwellTimeS), (stop.stopInOs ? 1 : 0) | (stop.stopInSp ? 2 : 0) | (stop.stopInEx ? 4 : 0)]);
    const scenarios = line.scenarios.map((scenario): EncodedScenario => {
      const legs: number[] = [];
      for (const leg of scenario.legs) legs.push(stopIndex.get(leg.fromStopId) ?? missingValue, stopIndex.get(leg.toStopId) ?? missingValue, Math.round(leg.fromStationingKm * 1000), Math.round(leg.toStationingKm * 1000), Math.round(leg.lengthKm * 1000), millis(leg.rawRunS), millis(leg.scheduledRunS), millis(leg.dwellAtToS), millis(leg.scheduledDwellAtToS), millis(leg.maxSpeedKmh));
      return [scenario.tier, scenario.vehicleClass, scenario.pattern, scenario.direction, scenario.status, millis(scenario.rawOriginDestS), millis(scenario.scheduledOriginDestS), scenario.isLegRoundingRelaxed ? 1 : 0, scenario.vehicleName, scenario.directionLabel, `${scenario.originStopId ?? ""}|${scenario.destinationStopId ?? ""}`, legs, scenario.source, scenario.vehicleKey, scenario.vehicleIndex, millis(scenario.rawTotalRunS)];
    });
    return [line.lineId, line.lineNumber, line.lineName, line.category, Math.round(line.lengthKm * 1000), line.sourceFile, line.status, line.travelTimesStatus, line.generatedAt, line.coypuVersion, geometry, stops, scenarios, line.scheduleSettings, line.tiers, (line.electrified ? 1 : 0) | (line.narrowGauge ? 2 : 0), line.categoryColor];
  });
  const stations = network.stations.map((station): EncodedStation => [station.stationId, station.name, station.x, station.y, station.municipalityName, station.population ?? missingValue, station.lineIds.map((lineId) => lineIndex.get(lineId) ?? missingValue).filter((index) => index >= 0), (station.isJunction ? 1 : 0) | (station.isExStop ? 2 : 0) | (station.isSpStop ? 4 : 0), station.hubRank]);
  return { codecVersion, crs: network.crs, bbox: network.bbox, countryBbox: network.countryBbox, dataDate: network.dataDate, coypuVersions: network.coypuVersions, contentHash: network.contentHash, stations, lines };
}

// Decode an encoded network into the regular model, a missing LOD 3 falls back to LOD 2
export function decodeNetwork(encoded: EncodedNetwork): CompiledNetwork {
  const lineIds = encoded.lines.map((line) => line[0]);
  const stationIds = encoded.stations.map((station) => station[0]);
  const lines: NetworkLine[] = encoded.lines.map((encodedLine) => {
    const [lineId, lineNumber, lineName, encodedCategory, lengthM, sourceFile, status, travelTimesStatus, generatedAt, coypuVersion, geometry, encodedStops, encodedScenarios, scheduleSettings, tiers, flags = 0, categoryColor = null] = encodedLine;
    const category: LineCategory = typeof encodedCategory === "number" ? legacyCategoryCodes[encodedCategory] ?? "unspecified" : (encodedCategory as LineCategory);
    const lod2 = decodePolyline(geometry["lod2"] as [number[], number[], number[]]);
    const stops: LineStop[] = encodedStops.map(([stopId, stationIndex, stationingM, dwellS, flags]) => ({ stopId, stationId: stationIds[stationIndex] ?? "", stopName: "", stationingKm: stationingM / 1000, dwellTimeS: dwellS, stopInOs: (flags & 1) !== 0, stopInSp: (flags & 2) !== 0, stopInEx: (flags & 4) !== 0 }));
    const stopIdAt = (index: number) => (encodedStops[index] as [string, number, number, number, number] | undefined)?.[0] ?? "";
    const scale = encoded.codecVersion >= 2 ? 1000 : 10;
    const scenarios: TravelScenario[] = encodedScenarios.map(([tier, vehicleClass, pattern, direction, scenarioStatus, rawOd, scheduledOd, relaxed, vehicleName, directionLabel, endpoints, legs, source = "matrix", vehicleKey = vehicleClass, vehicleIndex = 0, rawTotal = missingValue]) => {
      const [originStopId, destinationStopId] = endpoints.split("|");
      const decodedLegs: TravelScenario["legs"] = [];
      const stride = encoded.codecVersion >= 3 ? 10 : 8;
      for (let index = 0; index < legs.length; index += stride) {
        const extra = (offset: number) => (stride > offset ? timeOf(legs[index + offset] as number, scale) : null);
        decodedLegs.push({ fromStopId: stopIdAt(legs[index] as number), toStopId: stopIdAt(legs[index + 1] as number), fromStationingKm: (legs[index + 2] as number) / 1000, toStationingKm: (legs[index + 3] as number) / 1000, lengthKm: (legs[index + 4] as number) / 1000, rawRunS: timeOf(legs[index + 5] as number, scale), scheduledRunS: timeOf(legs[index + 6] as number, scale), dwellAtToS: timeOf(legs[index + 7] as number, scale) ?? 0, scheduledDwellAtToS: extra(8), maxSpeedKmh: extra(9) });
      }
      const scenarioSource = source === "classical" ? "classical" : "matrix";
      const scenarioKey = scenarioSource === "classical" ? `classical|${vehicleKey}` : `matrix|${tier}|${vehicleKey}|${pattern}|${direction}`;
      return { scenarioKey, source: scenarioSource, tier: tier as TierKey, vehicleClass: vehicleClass as VehicleClass, vehicleKey, vehicleIndex, vehicleName, pattern: pattern as PatternKey, direction: direction as DirectionKey, status: scenarioStatus, directionLabel, originStopId: originStopId || null, destinationStopId: destinationStopId || null, rawTotalRunS: timeOf(rawTotal, scale), rawOriginDestS: timeOf(rawOd, scale), scheduledOriginDestS: timeOf(scheduledOd, scale), isLegRoundingRelaxed: relaxed === 1, legs: decodedLegs };
    });
    return { lineId, lineNumber, lineName, category, categoryColor, lengthKm: lengthM / 1000, sourceFile, status: status as FileStatus, travelTimesStatus, generatedAt, coypuVersion, geometry: { lod1: decodePolyline(geometry["lod1"] as [number[], number[], number[]]), lod2, lod3: geometry["lod3"] ? decodePolyline(geometry["lod3"]) : lod2 }, stops, scenarios, scheduleSettings, tiers: tiers as TierKey[], electrified: (flags & 1) !== 0, narrowGauge: (flags & 2) !== 0 };
  });
  const stations: NetworkStation[] = encoded.stations.map(([stationId, name, x, y, municipalityName, population, lineIndexes, flags, hubRank]) => ({ stationId, name, x, y, municipalityName, population: population === missingValue ? null : population, lineIds: lineIndexes.map((index) => lineIds[index] ?? ""), isJunction: (flags & 1) !== 0, isExStop: (flags & 2) !== 0, isSpStop: (flags & 4) !== 0, hubRank }));
  const stationNames = new Map(stations.map((station) => [station.stationId, station.name]));
  for (const line of lines) for (const stop of line.stops) stop.stopName = stationNames.get(stop.stationId) ?? stop.stopId;
  return { formatVersion: 1, crs: encoded.crs, bbox: encoded.bbox, countryBbox: encoded.countryBbox ?? encoded.bbox, lines, stations, files: [], warnings: [], dataDate: encoded.dataDate, coypuVersions: encoded.coypuVersions, contentHash: encoded.contentHash };
}

type EncodedFeature = [string, string, number[][], number?];

export interface EncodedBasemap {
  sources: string[];
  layers: Array<[string, string, string, Record<string, EncodedFeature[]>]>;
}

// Delta encode interleaved coordinates of one part
function encodePart(part: readonly number[]): number[] {
  const encoded: number[] = [];
  let previousX = 0;
  let previousY = 0;
  for (let index = 0; index < part.length; index += 2) {
    const x = Math.round(part[index] as number);
    const y = Math.round(part[index + 1] as number);
    encoded.push(x - previousX, y - previousY);
    previousX = x;
    previousY = y;
  }
  return encoded;
}

// Undo encodePart
function decodePart(encoded: readonly number[]): number[] {
  const part: number[] = [];
  let x = 0;
  let y = 0;
  for (let index = 0; index < encoded.length; index += 2) {
    x += encoded[index] as number;
    y += encoded[index + 1] as number;
    part.push(x, y);
  }
  return part;
}

// Encode the chosen basemap layers and levels of detail
export function encodeBasemap(basemap: ProjectedBasemap, layerKeys: readonly BasemapLayerKey[], includeLod3: boolean): EncodedBasemap {
  const layers = basemap.layers
    .filter((layer) => layerKeys.includes(layer.key))
    .map((layer): [string, string, string, Record<string, EncodedFeature[]>] => {
      const lods: Record<string, EncodedFeature[]> = {};
      for (const lodKey of includeLod3 ? ["lod1", "lod2", "lod3"] as const : ["lod1", "lod2"] as const) {
        lods[lodKey] = layer.lods[lodKey].map((feature): EncodedFeature => [feature.name, feature.code, feature.parts.map(encodePart), feature.rank]);
      }
      return [layer.key, layer.kind, layer.source, lods];
    });
  const sources = [...new Set(layers.map((layer) => layer[2]).filter((source) => source.length > 0))];
  return { sources, layers };
}

// Decode an encoded basemap, a missing LOD 3 falls back to LOD 2
export function decodeBasemap(encoded: EncodedBasemap, crsCode: string): ProjectedBasemap {
  const layers: BasemapLayer[] = encoded.layers.map(([key, kind, source, lods]) => {
    const decodeFeatures = (features: EncodedFeature[] | undefined): BasemapFeature[] => (features ?? []).map(([name, code, parts, rank = 1]) => ({ name, code, rank, parts: parts.map(decodePart) }));
    const lod2 = decodeFeatures(lods["lod2"]);
    return { key: key as BasemapLayerKey, kind: kind as "polygon" | "line", source, lods: { lod1: decodeFeatures(lods["lod1"]), lod2, lod3: lods["lod3"] ? decodeFeatures(lods["lod3"]) : lod2 } };
  });
  return { crsCode, layers, sources: encoded.sources };
}
