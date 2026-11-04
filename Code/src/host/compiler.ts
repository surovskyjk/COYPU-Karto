// Assembles line sources into one projected network: station merging, hub ranks and per-LOD simplification
import { createHash } from "node:crypto";
import type { Bbox, ChainedPolyline, CompiledNetwork, FileReport, LineAttributes, LineStop, NetworkLine, NetworkStation } from "../core/model/types.ts";
import { simplifyIndices } from "../core/geometry/simplify.ts";
import { compareNatural, compareOrdinal, foldText, slugify } from "../core/text.ts";
import type { NetworkSettings } from "./config.ts";
import type { LineSource } from "./lineSource.ts";
import { buildCrsInfo, createProjector } from "./projection.ts";
import type { Projector } from "./projection.ts";

export const networkFormatVersion = 1;

export interface StationOverrides {
  aliases: Record<string, string>;
}

export interface CompileInput {
  sources: LineSource[];
  reports: FileReport[];
  crsCode: string;
  settings: NetworkSettings;
  overrides: StationOverrides;
  lineAttributes?: Record<string, LineAttributes>;
}

interface StationDraft {
  stationId: string;
  key: string;
  name: string;
  memberXs: number[];
  memberYs: number[];
  municipalityName: string;
  population: number | null;
  lineNumbers: Set<string>;
  lineIds: Set<string>;
  isExStop: boolean;
  isSpStop: boolean;
}

// Fallback extent of Czechia in WGS84 used when no line is loaded yet
const czechExtentLonLat = { minLon: 12.09, minLat: 48.55, maxLon: 18.86, maxLat: 51.06 };

// Round a coordinate to whole metres so compiled output is stable across platforms
function roundMetre(value: number): number {
  return Math.round(value);
}

// Round a chainage to five decimals like COYPU does
function roundKm(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

// Projected geometry per line source and CRS, reused while the same source object stays cached
const geometryCache = new WeakMap<LineSource, Map<string, NetworkLine["geometry"]>>();

// Cached projected and simplified geometry of a line source
function cachedGeometry(source: LineSource, projector: Projector, settings: NetworkSettings): NetworkLine["geometry"] {
  const key = `${projector.definition.code}|${JSON.stringify(settings.simplifyToleranceM)}`;
  let perSource = geometryCache.get(source);
  if (!perSource) {
    perSource = new Map();
    geometryCache.set(source, perSource);
  }
  let geometry = perSource.get(key);
  if (!geometry) {
    geometry = buildGeometry(source, projector, settings);
    perSource.set(key, geometry);
  }
  return geometry;
}

// Pre-simplify a WGS84 centerline in local metres, project the kept vertices and simplify per level of detail
function buildGeometry(source: LineSource, projector: Projector, settings: NetworkSettings): NetworkLine["geometry"] {
  const { lon, lat, km } = source.centerline;
  const referenceLat = ((lat[0] ?? 50) * Math.PI) / 180;
  const metresPerDegreeY = 111320;
  const metresPerDegreeX = 111320 * Math.cos(referenceLat);
  const localXs = lon.map((value) => value * metresPerDegreeX);
  const localYs = lat.map((value) => value * metresPerDegreeY);
  const preKept = simplifyIndices(localXs, localYs, Math.min(settings.simplifyToleranceM.lod3 / 4, 1));
  const xs: number[] = [];
  const ys: number[] = [];
  const kms: number[] = [];
  for (const index of preKept) {
    const [x, y] = projector.forward(lon[index] as number, lat[index] as number);
    xs.push(x);
    ys.push(y);
    kms.push(km[index] as number);
  }
  const simplifyLevel = (tolerance: number): ChainedPolyline => {
    const kept = simplifyIndices(xs, ys, tolerance);
    return {
      xs: kept.map((index) => roundMetre(xs[index] as number)),
      ys: kept.map((index) => roundMetre(ys[index] as number)),
      kms: kept.map((index) => roundKm(kms[index] as number)),
    };
  };
  return {
    lod1: simplifyLevel(settings.simplifyToleranceM.lod1),
    lod2: simplifyLevel(settings.simplifyToleranceM.lod2),
    lod3: simplifyLevel(settings.simplifyToleranceM.lod3),
  };
}

// Unique line identifier derived from the file path, stable between runs
export function lineIdOf(fileName: string): string {
  return fileName.replace(/\\/g, "/").replace(/\.coypu$/i, "");
}

// Hub rank 0 to 3 of a merged station from its lines, pattern membership and population
function hubRankOf(draft: StationDraft, settings: NetworkSettings): number {
  const population = draft.population ?? 0;
  if (draft.lineNumbers.size >= 3 || population >= settings.hubPopulationRank3) return 3;
  if (draft.lineNumbers.size >= 2 || draft.isExStop || population >= settings.hubPopulationRank2) return 2;
  if (draft.isSpStop) return 1;
  return 0;
}

// Projected extent of Czechia, sampled along the edges of its longitude and latitude box because a projected box is curved
function countryBboxOf(projector: Projector): Bbox {
  const { minLon, minLat, maxLon, maxLat } = czechExtentLonLat;
  const bbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let step = 0; step <= 8; step += 1) {
    const lon = minLon + ((maxLon - minLon) * step) / 8;
    const lat = minLat + ((maxLat - minLat) * step) / 8;
    for (const [sampleLon, sampleLat] of [[lon, minLat], [lon, maxLat], [minLon, lat], [maxLon, lat]] as const) {
      const [x, y] = projector.forward(sampleLon, sampleLat);
      bbox.minX = Math.min(bbox.minX, x);
      bbox.minY = Math.min(bbox.minY, y);
      bbox.maxX = Math.max(bbox.maxX, x);
      bbox.maxY = Math.max(bbox.maxY, y);
    }
  }
  return { minX: roundMetre(bbox.minX), minY: roundMetre(bbox.minY), maxX: roundMetre(bbox.maxX), maxY: roundMetre(bbox.maxY) };
}

// Union of two boxes
function unionBbox(left: Bbox, right: Bbox): Bbox {
  return { minX: Math.min(left.minX, right.minX), minY: Math.min(left.minY, right.minY), maxX: Math.max(left.maxX, right.maxX), maxY: Math.max(left.maxY, right.maxY) };
}

// Union of all line vertices and station positions, or the projected extent of Czechia when empty
function computeBbox(lines: NetworkLine[], stations: NetworkStation[], projector: Projector): Bbox {
  const bbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const extend = (x: number, y: number) => {
    bbox.minX = Math.min(bbox.minX, x);
    bbox.minY = Math.min(bbox.minY, y);
    bbox.maxX = Math.max(bbox.maxX, x);
    bbox.maxY = Math.max(bbox.maxY, y);
  };
  for (const line of lines) line.geometry.lod3.xs.forEach((x, index) => extend(x, line.geometry.lod3.ys[index] as number));
  for (const station of stations) extend(station.x, station.y);
  if (!Number.isFinite(bbox.minX)) return countryBboxOf(projector);
  return { minX: roundMetre(bbox.minX), minY: roundMetre(bbox.minY), maxX: roundMetre(bbox.maxX), maxY: roundMetre(bbox.maxY) };
}

// Compile all line sources into one network in the requested display CRS
export function compileNetwork(input: CompileInput): CompiledNetwork {
  const projector = createProjector(input.crsCode);
  const settings = input.settings;
  const warnings: string[] = [];
  const sources = [...input.sources].sort((left, right) => compareNatural(left.lineNumber, right.lineNumber) || compareOrdinal(left.fileName, right.fileName));
  const drafts: StationDraft[] = [];
  const draftsByKey = new Map<string, StationDraft[]>();
  const usedIds = new Set<string>();
  const lines: NetworkLine[] = [];

  for (const source of sources) {
    warnings.push(...source.warnings);
    const lineId = lineIdOf(source.fileName);
    const stops: LineStop[] = [];
    const orderedStops = [...source.stops].sort((left, right) => left.stationingKm - right.stationingKm || compareOrdinal(left.stopId, right.stopId));
    for (const stop of orderedStops) {
      const canonicalName = input.overrides.aliases[stop.stopName] ?? stop.stopName;
      const key = foldText(canonicalName);
      const [x, y] = projector.forward(stop.lon, stop.lat);
      const candidates = draftsByKey.get(key) ?? [];
      let draft = candidates.find((candidate) => Math.hypot((candidate.memberXs[0] as number) - x, (candidate.memberYs[0] as number) - y) <= settings.stationMergeDistanceM);
      if (!draft) {
        let stationId = `st:${slugify(canonicalName)}`;
        for (let suffix = 2; usedIds.has(stationId); suffix += 1) stationId = `st:${slugify(canonicalName)}:${suffix}`;
        usedIds.add(stationId);
        draft = { stationId, key, name: canonicalName, memberXs: [], memberYs: [], municipalityName: "", population: null, lineNumbers: new Set(), lineIds: new Set(), isExStop: false, isSpStop: false };
        drafts.push(draft);
        draftsByKey.set(key, [...candidates, draft]);
      }
      draft.memberXs.push(x);
      draft.memberYs.push(y);
      if (!draft.municipalityName && stop.municipalityName) draft.municipalityName = stop.municipalityName;
      if (stop.population !== null) draft.population = Math.max(draft.population ?? 0, stop.population);
      draft.lineNumbers.add(source.lineNumber || lineId);
      draft.lineIds.add(lineId);
      draft.isExStop ||= stop.stopInEx;
      draft.isSpStop ||= stop.stopInSp || stop.stopInEx;
      stops.push({
        stopId: stop.stopId,
        stationId: draft.stationId,
        stopName: stop.stopName,
        stationingKm: roundKm(stop.stationingKm),
        dwellTimeS: stop.dwellTimeS,
        stopInOs: stop.stopInOs,
        stopInSp: stop.stopInSp,
        stopInEx: stop.stopInEx,
      });
    }
    lines.push({
      lineId,
      lineNumber: source.lineNumber,
      lineName: source.lineName,
      category: source.category,
      categoryColor: source.categoryColor,
      lengthKm: roundKm(source.lengthKm),
      sourceFile: source.fileName,
      status: source.status,
      travelTimesStatus: source.travelTimesStatus,
      generatedAt: source.generatedAt,
      coypuVersion: source.coypuVersion,
      geometry: cachedGeometry(source, projector, settings),
      stops,
      scenarios: source.scenarios,
      scheduleSettings: source.scheduleSettings,
      tiers: [...new Set(source.scenarios.filter((scenario) => scenario.source === "matrix").map((scenario) => scenario.tier))].sort(),
      electrified: input.lineAttributes?.[lineId]?.electrified ?? false,
      narrowGauge: input.lineAttributes?.[lineId]?.narrowGauge ?? false,
    });
  }

  const stations: NetworkStation[] = drafts
    .map((draft) => {
      const memberCount = draft.memberXs.length;
      return {
        stationId: draft.stationId,
        name: draft.name,
        x: roundMetre(draft.memberXs.reduce((sum, value) => sum + value, 0) / memberCount),
        y: roundMetre(draft.memberYs.reduce((sum, value) => sum + value, 0) / memberCount),
        municipalityName: draft.municipalityName,
        population: draft.population,
        lineIds: [...draft.lineIds].sort(compareOrdinal),
        isJunction: draft.lineNumbers.size >= 2,
        isExStop: draft.isExStop,
        isSpStop: draft.isSpStop,
        hubRank: hubRankOf(draft, settings),
      };
    })
    .sort((left, right) => compareOrdinal(left.stationId, right.stationId));

  const lineNumberCounts = new Map<string, number>();
  for (const line of lines) lineNumberCounts.set(line.lineNumber, (lineNumberCounts.get(line.lineNumber) ?? 0) + 1);
  for (const [lineNumber, count] of lineNumberCounts) {
    if (lineNumber && count > 1) warnings.push(`line ${lineNumber} is split over ${count} files, they are shown as one line number`);
  }
  const scheduleTexts = new Set(lines.filter((line) => line.scheduleSettings).map((line) => JSON.stringify(line.scheduleSettings)));
  if (scheduleTexts.size > 1) warnings.push("lines use different COYPU timetable margins or rounding, scheduled times are not directly comparable");

  const bbox = computeBbox(lines, stations, projector);
  const countryBbox = countryBboxOf(projector);
  const marginX = (bbox.maxX - bbox.minX) * 0.1 + 5000;
  const marginY = (bbox.maxY - bbox.minY) * 0.1 + 5000;
  const crs = buildCrsInfo(projector, unionBbox({ minX: bbox.minX - marginX, minY: bbox.minY - marginY, maxX: bbox.maxX + marginX, maxY: bbox.maxY + marginY }, countryBbox));
  const dataDate = lines.reduce((latest, line) => (line.generatedAt > latest ? line.generatedAt : latest), "");
  const coypuVersions = [...new Set(lines.map((line) => line.coypuVersion))].sort(compareNatural);
  const files = [...input.reports].sort((left, right) => compareOrdinal(left.fileName, right.fileName));

  const network: CompiledNetwork = { formatVersion: networkFormatVersion, crs, bbox, countryBbox, lines, stations, files, warnings, dataDate, coypuVersions, contentHash: "" };
  network.contentHash = createHash("sha256").update(JSON.stringify({ ...network, files: [] })).digest("hex");
  return network;
}
