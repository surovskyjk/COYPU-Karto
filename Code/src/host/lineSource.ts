// Normalizes one validated Karto dataset into a CRS independent line source with mapped vehicle classes
import type { KartoDataset } from "./datasetSchema.ts";
import type { DirectionKey, FileStatus, LineCategory, PatternKey, ScheduleSettings, TierKey, TravelLeg, TravelScenario, VehicleClass } from "../core/model/types.ts";
import { tierKeys } from "../core/model/types.ts";
import { foldText } from "../core/text.ts";

export interface SourceStop {
  stopId: string;
  stopName: string;
  stationingKm: number;
  dwellTimeS: number;
  municipalityName: string;
  population: number | null;
  stopInOs: boolean;
  stopInSp: boolean;
  stopInEx: boolean;
  lon: number;
  lat: number;
}

export interface LineSource {
  fileName: string;
  lineNumber: string;
  lineName: string;
  category: LineCategory;
  lengthKm: number;
  centerline: { lon: number[]; lat: number[]; km: number[] };
  stops: SourceStop[];
  scenarios: TravelScenario[];
  scheduleSettings: ScheduleSettings | null;
  travelTimesStatus: string;
  travelTimesEvaluatedAt: string;
  status: FileStatus;
  generatedAt: string;
  coypuVersion: string;
  projectTitle: string;
  sourceCrs: string;
  vehicleNames: string[];
  warnings: string[];
}

// Map a COYPU vehicle name to one of the three Karto baseline classes using the alias table
export function vehicleClassOf(vehicleName: string, aliases: Record<string, string[]>): VehicleClass {
  const folded = foldText(vehicleName);
  for (const [vehicleClass, names] of Object.entries(aliases)) {
    if (names.some((name) => foldText(name) === folded)) return vehicleClass as VehicleClass;
  }
  if (/\brs1\b|\b650\b|\b840\b/.test(folded)) return "RS1";
  if (/\bbemu\b/.test(folded)) return "BEMU";
  if (/\bexpres|\b230\b/.test(folded)) return "Expres";
  return "other";
}

// Line category code of the dataset mapped to the Karto category
function categoryOf(code: string): LineCategory {
  if (code === "national") return "national";
  if (code === "regional") return "regional";
  return "unspecified";
}

// File status from the travel time status COYPU stored
function statusOf(travelTimesStatus: string): FileStatus {
  if (travelTimesStatus === "ok") return "ok";
  if (travelTimesStatus === "stale") return "stale";
  return "missing";
}

// Build the line source of one dataset, dropping samples and stops without coordinates
export function buildLineSource(fileName: string, dataset: KartoDataset, aliases: Record<string, string[]>): LineSource {
  const warnings: string[] = [];
  const centerline = { lon: [] as number[], lat: [] as number[], km: [] as number[] };
  const source = dataset.centerline;
  for (let index = 0; index < source.lat.length; index += 1) {
    const lat = source.lat[index];
    const lon = source.lon[index];
    const km = source.stationingKm[index];
    if (typeof lat === "number" && typeof lon === "number" && typeof km === "number") {
      centerline.lat.push(lat);
      centerline.lon.push(lon);
      centerline.km.push(km);
    }
  }
  const stops: SourceStop[] = [];
  for (const stop of dataset.stops) {
    const stationingKm = stop.activeStationingKm ?? stop.stationingKm;
    if (stop.lat === null || stop.lon === null || stationingKm === null) {
      warnings.push(`${fileName}: stop ${stop.stopName} has no coordinates and is skipped`);
      continue;
    }
    stops.push({
      stopId: stop.stopId,
      stopName: stop.stopName,
      stationingKm,
      dwellTimeS: stop.dwellTimeS ?? 0,
      municipalityName: stop.municipalityName ?? "",
      population: stop.population ?? null,
      stopInOs: stop.stopInOs,
      stopInSp: stop.stopInSp,
      stopInEx: stop.stopInEx,
      lon: stop.lon,
      lat: stop.lat,
    });
  }
  const scenarios: TravelScenario[] = [];
  const seenKeys = new Set<string>();
  const unmappedVehicles = new Set<string>();
  for (const scenario of dataset.travelTimes.scenarios) {
    const tier = scenario.profileKey as TierKey;
    if (!tierKeys.includes(tier)) continue;
    const vehicleClass = vehicleClassOf(scenario.vehicleName, aliases);
    if (vehicleClass === "other") {
      unmappedVehicles.add(scenario.vehicleName);
      continue;
    }
    const pattern = scenario.patternKey as PatternKey;
    const direction = scenario.direction as DirectionKey;
    const scenarioKey = `${tier}|${vehicleClass}|${pattern}|${direction}`;
    if (seenKeys.has(scenarioKey)) {
      warnings.push(`${fileName}: more vehicles map to ${vehicleClass}, only the first one is used`);
      continue;
    }
    seenKeys.add(scenarioKey);
    const legs: TravelLeg[] = scenario.sections.map((section) => ({
      fromStopId: section.fromStopId,
      toStopId: section.toStopId,
      fromStationingKm: section.fromStationingKm ?? 0,
      toStationingKm: section.toStationingKm ?? 0,
      lengthKm: section.lengthKm ?? 0,
      rawRunS: section.rawRunS,
      scheduledRunS: section.scheduledRunS,
      dwellAtToS: section.dwellAtToS ?? 0,
    }));
    scenarios.push({
      scenarioKey,
      tier,
      vehicleClass,
      vehicleName: scenario.vehicleName,
      pattern,
      direction,
      status: scenario.status,
      directionLabel: scenario.directionLabel ?? "",
      originStopId: scenario.originStopId,
      destinationStopId: scenario.destinationStopId,
      rawOriginDestS: scenario.rawOriginDestS,
      scheduledOriginDestS: scenario.scheduledOriginDestS,
      isLegRoundingRelaxed: scenario.isLegRoundingRelaxed ?? false,
      legs,
    });
  }
  for (const vehicleName of unmappedVehicles) {
    warnings.push(`${fileName}: vehicle "${vehicleName}" matches no Karto class, add it to config/vehicleAliases.json`);
  }
  scenarios.sort((left, right) => (left.scenarioKey < right.scenarioKey ? -1 : left.scenarioKey > right.scenarioKey ? 1 : 0));
  const lengthKm = dataset.line.lengthKm ?? (centerline.km.length > 0 ? (centerline.km[centerline.km.length - 1] as number) - (centerline.km[0] as number) : 0);
  return {
    fileName,
    lineNumber: dataset.line.lineNumber.trim(),
    lineName: dataset.line.lineName.trim(),
    category: categoryOf(dataset.line.lineCategory),
    lengthKm,
    centerline,
    stops,
    scenarios,
    scheduleSettings: dataset.travelTimes.scheduleSettings ?? null,
    travelTimesStatus: dataset.travelTimes.status,
    travelTimesEvaluatedAt: dataset.travelTimes.evaluatedAt ?? "",
    status: statusOf(dataset.travelTimes.status),
    generatedAt: dataset.generatedAt,
    coypuVersion: dataset.application.version,
    projectTitle: dataset.line.projectTitle ?? "",
    sourceCrs: dataset.crs.source,
    vehicleNames: dataset.vehicles.map((vehicle) => vehicle.vehicleName),
    warnings,
  };
}
