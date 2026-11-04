// Builds the world space scene of one state: basemap layers, coloured track pieces, station symbols and label requests
import type { BasemapLayer, BasemapLayerKey, Bbox, ChainedPolyline, CompiledNetwork, DirectionKey, LineCategory, LodLevel, NetworkLine, NetworkStation, ProjectedBasemap, TimeMetric } from "../model/types.ts";
import { pointAtKm, sliceByKm } from "../geometry/polyline.ts";
import { resolveLines } from "../scenarioResolver.ts";
import type { ResolvedLine, ScenarioState } from "../scenarioResolver.ts";
import { foldText } from "../text.ts";
import { buildSegments, commercialSpeedKmh, formatTravelTime, segmentSeconds } from "../travelTimes.ts";
import type { TimedSegment } from "../travelTimes.ts";
import { categoryColorOf, categoryRank, isMainCategory } from "../lineCategories.ts";
import { defaultLayerVisibility, electrificationColors, nameStyleOf, networkPalette, networkTrackWidth, palette, speedColor, trackWidth, vehicleColorOf } from "./styles.ts";
import type { ColorMode, MarkerKind, TextStyleKey, ViewMode } from "./styles.ts";

export interface DisplayState {
  colorMode: ColorMode;
  layers: Partial<Record<BasemapLayerKey, boolean>>;
  locale: string;
  uncategorizedAs: LineCategory;
  viewMode?: ViewMode;
  showTimesInNetwork?: boolean;
}

export interface TrackPiece {
  key: string;
  lineId: string;
  category: LineCategory;
  xs: number[];
  ys: number[];
  bbox: Bbox;
  color: string;
  width: number;
  isDashed: boolean;
  decoration: "ticks" | null;
  isHidden: boolean;
  segment: TimedSegment | null;
}

export interface StationSymbol {
  station: NetworkStation;
  kind: MarkerKind;
  trackAngles: number[];
  isServed: boolean;
  label: string;
  styleKey: TextStyleKey;
  isCapital: boolean;
}

export interface LineNumberRequest {
  key: string;
  lineId: string;
  text: string;
  xs: number[];
  ys: number[];
  priority: number;
}

export interface TimeLabelRequest {
  key: string;
  segment: TimedSegment;
  text: string;
  xs: number[];
  ys: number[];
  travelsForward: boolean;
  priority: number;
}

export interface Scene {
  lod: LodLevel;
  viewMode: ViewMode;
  basemapLayers: Array<{ layer: BasemapLayer; features: BasemapLayer["lods"]["lod1"] }>;
  tracks: TrackPiece[];
  stations: StationSymbol[];
  timeLabels: TimeLabelRequest[];
  lineNumberLabels: LineNumberRequest[];
  resolved: ResolvedLine[];
  segments: TimedSegment[];
  usedVehicleClasses: string[];
  usedCategories: LineCategory[];
  hasNoDataLines: boolean;
  metric: TimeMetric;
}

// Weight of a category in drawing and label order: lines without a category first and lowest, TEN-T last and highest
function categoryWeight(category: LineCategory): number {
  return categoryRank("unspecified") - categoryRank(category);
}

// Regional capitals of Czechia, written in capitals by the network view like the national network timetable map
const regionalCapitals = new Set(["Praha", "Brno", "Ostrava", "Plzeň", "Liberec", "Olomouc", "České Budějovice", "Hradec Králové", "Ústí nad Labem", "Pardubice", "Zlín", "Karlovy Vary", "Jihlava"].map(foldText));

// Bounding box of a coordinate list
export function boundsOf(xs: readonly number[], ys: readonly number[]): Bbox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let index = 0; index < xs.length; index += 1) {
    const x = xs[index] as number;
    const y = ys[index] as number;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

// Geometry of a line at a level of detail
export function geometryAt(line: NetworkLine, lod: LodLevel): ChainedPolyline {
  return lod === 1 ? line.geometry.lod1 : lod === 2 ? line.geometry.lod2 : line.geometry.lod3;
}

// Base colour of a resolved line for the colour mode, before any per segment speed colouring
function lineColor(entry: ResolvedLine, colorMode: ColorMode): string {
  if (colorMode === "category") return categoryColorOf(entry.effectiveCategory, entry.effectiveCategory === entry.line.category ? entry.line.categoryColor : null);
  if (colorMode === "vehicle") return vehicleColorOf(entry.assignment.vehicleClass);
  if (colorMode === "efficiency") return palette.noData;
  if (colorMode === "electrification") return entry.line.electrified ? electrificationColors.electrified : electrificationColors.nonElectrified;
  return palette.trackBlue;
}

// Marker kind of a station at a level of detail, null when it is hidden at that level
function markerKindOf(station: NetworkStation, lod: LodLevel, isServed: boolean, isNetwork: boolean): MarkerKind | null {
  if (isNetwork) {
    if (station.hubRank >= 3) return "hub3";
    if (station.hubRank >= 2) return "hub2";
    if (station.hubRank >= 1) return "sp";
    return lod === 3 ? "os" : null;
  }
  if (!isServed) return lod === 3 ? "pass" : null;
  if (station.hubRank >= 3) return "hub3";
  if (station.hubRank >= 2) return "hub2";
  if (lod === 1) return null;
  if (station.hubRank >= 1) return "sp";
  return lod === 3 ? "os" : null;
}

// Build the complete scene for a network, basemap and state at one level of detail
export function buildScene(network: CompiledNetwork, basemap: ProjectedBasemap | null, scenario: ScenarioState, display: DisplayState, lod: LodLevel): Scene {
  const lodKey = lod === 1 ? "lod1" : lod === 2 ? "lod2" : "lod3";
  const basemapLayers = (basemap?.layers ?? [])
    .filter((layer) => display.layers[layer.key] ?? defaultLayerVisibility[layer.key])
    .map((layer) => ({ layer, features: layer.lods[lodKey] }))
    .filter((entry) => entry.features.length > 0);
  const stationsById = new Map(network.stations.map((station) => [station.stationId, station]));
  const resolved = resolveLines(network.lines, scenario, display.uncategorizedAs);
  const viewMode: ViewMode = display.viewMode === "network" ? "network" : "travelTimes";
  const isNetwork = viewMode === "network";
  const showTimes = !isNetwork || display.showTimesInNetwork === true;
  const tracks: TrackPiece[] = [];
  const timeLabels: TimeLabelRequest[] = [];
  const lineNumberLabels: LineNumberRequest[] = [];
  const allSegments: TimedSegment[] = [];
  const servedStationIds = new Set<string>();
  const trackAnglesByStation = new Map<string, number[]>();
  let hasNoDataLines = false;

  const ordered = [...resolved].sort((left, right) => categoryWeight(left.effectiveCategory) - categoryWeight(right.effectiveCategory) || (left.line.lineId < right.line.lineId ? -1 : 1));
  for (const entry of ordered) {
    const geometry = geometryAt(entry.line, lod);
    const directions = showTimes ? (Object.keys(entry.scenarios) as DirectionKey[]) : [];
    const hasData = directions.length > 0;
    const base = { key: `${entry.line.lineId}|base`, lineId: entry.line.lineId, category: entry.effectiveCategory, xs: geometry.xs, ys: geometry.ys, bbox: boundsOf(geometry.xs, geometry.ys), isHidden: false, segment: null };
    let width: number;
    if (isNetwork) {
      const isMain = isMainCategory(entry.effectiveCategory);
      width = networkTrackWidth(isMain, lod) * (entry.line.narrowGauge ? 0.75 : 1);
      tracks.push({ ...base, color: networkPalette.track, width, isDashed: entry.line.narrowGauge, decoration: entry.line.electrified ? "ticks" : null });
      if (entry.line.lineNumber) lineNumberLabels.push({ key: entry.line.lineId, lineId: entry.line.lineId, text: entry.line.lineNumber, xs: geometry.xs, ys: geometry.ys, priority: 250 + (isMain ? 5 : 0) });
    } else {
      width = trackWidth(entry.effectiveCategory, lod, display.colorMode);
      hasNoDataLines ||= !hasData;
      tracks.push({ ...base, color: hasData ? lineColor(entry, display.colorMode) : palette.noData, width, isDashed: !hasData, decoration: null });
    }
    for (const stop of entry.line.stops) {
      const angle = pointAtKm(geometry, stop.stationingKm).angle;
      const angles = trackAnglesByStation.get(stop.stationId) ?? [];
      angles.push(angle);
      trackAnglesByStation.set(stop.stationId, angles);
    }
    directions.forEach((direction, directionIndex) => {
      const scenarioEntry = entry.scenarios[direction];
      if (!scenarioEntry) return;
      for (const stopId of scenarioEntry.legs.flatMap((leg) => [leg.fromStopId, leg.toStopId])) {
        const stop = entry.line.stops.find((candidate) => candidate.stopId === stopId);
        if (stop) servedStationIds.add(stop.stationId);
      }
      const segments = buildSegments(entry.line, scenarioEntry, lod, stationsById);
      for (const segment of segments) {
        allSegments.push(segment);
        const slice = sliceByKm(geometry, segment.fromKm, segment.toKm);
        if (directionIndex === 0) {
          const color = isNetwork ? networkPalette.track : display.colorMode === "efficiency" ? speedColor(commercialSpeedKmh(segment, scenario.metric)) : lineColor(entry, display.colorMode);
          tracks.push({ key: `${entry.line.lineId}|${direction}|${segment.fromStopId}`, lineId: entry.line.lineId, category: entry.effectiveCategory, xs: slice.xs, ys: slice.ys, bbox: boundsOf(slice.xs, slice.ys), color, width, isDashed: false, decoration: null, isHidden: isNetwork, segment });
        }
        const seconds = segmentSeconds(segment, scenario.metric);
        if (seconds === null) continue;
        timeLabels.push({
          key: `${entry.line.lineId}|${direction}|${segment.fromStopId}|${segment.toStopId}`,
          segment,
          text: formatTravelTime(seconds),
          xs: slice.xs,
          ys: slice.ys,
          travelsForward: segment.toKm >= segment.fromKm,
          priority: 100 + categoryWeight(entry.effectiveCategory) * 10 + Math.min(segment.lengthKm, 99) / 10,
        });
      }
    });
  }

  const visibleLineIds = new Set(resolved.map((entry) => entry.line.lineId));
  const stations: StationSymbol[] = [];
  for (const station of network.stations) {
    if (!station.lineIds.some((lineId) => visibleLineIds.has(lineId))) continue;
    const isServed = isNetwork || servedStationIds.has(station.stationId) || resolved.every((entry) => Object.keys(entry.scenarios).length === 0);
    const kind = markerKindOf(station, lod, isServed, isNetwork);
    if (!kind) continue;
    stations.push({ station, kind, trackAngles: trackAnglesByStation.get(station.stationId) ?? [], isServed, label: station.name, styleKey: nameStyleOf(kind, viewMode), isCapital: false });
  }
  if (isNetwork) markCapitals(stations);
  const markerOrder: Record<MarkerKind, number> = { pass: 0, os: 1, sp: 2, hub2: 3, hub3: 4 };
  stations.sort((left, right) => markerOrder[left.kind] - markerOrder[right.kind] || (left.station.stationId < right.station.stationId ? -1 : 1));

  return {
    lod,
    viewMode,
    basemapLayers,
    tracks,
    stations,
    timeLabels,
    lineNumberLabels,
    resolved,
    segments: allSegments,
    usedVehicleClasses: showTimes ? [...new Set(resolved.filter((entry) => Object.keys(entry.scenarios).length > 0).map((entry) => entry.assignment.vehicleClass))].sort() : [],
    usedCategories: [...new Set(resolved.map((entry) => entry.effectiveCategory))].sort(),
    hasNoDataLines,
    metric: scenario.metric,
  };
}

// Label the main station of every regional capital with the capitalised municipality name
function markCapitals(stations: StationSymbol[]): void {
  const best = new Map<string, StationSymbol>();
  for (const symbol of stations) {
    const municipality = foldText(symbol.station.municipalityName);
    if (!regionalCapitals.has(municipality)) continue;
    const current = best.get(municipality);
    const isBetter = !current
      || symbol.station.lineIds.length > current.station.lineIds.length
      || (symbol.station.lineIds.length === current.station.lineIds.length && (symbol.station.hubRank > current.station.hubRank
        || (symbol.station.hubRank === current.station.hubRank && (symbol.station.name.length < current.station.name.length
          || (symbol.station.name.length === current.station.name.length && symbol.station.stationId < current.station.stationId)))));
    if (isBetter) best.set(municipality, symbol);
  }
  for (const symbol of best.values()) {
    symbol.label = symbol.station.municipalityName.toLocaleUpperCase("cs-CZ");
    symbol.styleKey = "netHub3";
    symbol.isCapital = true;
  }
}
