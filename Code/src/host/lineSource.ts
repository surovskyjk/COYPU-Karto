// Normalizes one Karto dataset and its project extract into a CRS independent line source with every stored travel time
import type { KartoDataset } from "./datasetSchema.ts";
import type { DirectionKey, FileStatus, LineCategory, PatternKey, ScheduleSettings, TierKey, TravelLeg, TravelScenario, VehicleClass, VehicleKey } from "../core/model/types.ts";
import { patternKeys, tierKeys, vehicleNamePrefix } from "../core/model/types.ts";
import { categoryFromCoypu, storedCategoryColor } from "../core/lineCategories.ts";
import { foldText } from "../core/text.ts";
import { computeTravelTimeSectionDetails, legMaxSpeedKmh, normalizePatternKey, normalizeScheduleSettings, orderStopsForRun, runDirectionSign, scheduleLegs } from "./coypuRules.ts";
import type { RunStop, ScheduledTimes } from "./coypuRules.ts";
import type { MatrixCell, ProjectExtract, ProjectVehicle, StopRow } from "./coypuProject.ts";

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

// Tier, pattern and direction of the classical simulation stored in a file, with the number of vehicles that ran it
export interface ClassicalSummary {
  runCount: number;
  tier: TierKey;
  pattern: PatternKey;
  direction: DirectionKey;
}

export interface LineSource {
  fileName: string;
  lineNumber: string;
  lineName: string;
  category: LineCategory;
  categoryColor: string | null;
  lengthKm: number;
  centerline: { lon: number[]; lat: number[]; km: number[] };
  stops: SourceStop[];
  scenarios: TravelScenario[];
  scheduleSettings: ScheduleSettings | null;
  travelTimesStatus: string;
  travelTimesEvaluatedAt: string;
  isPrecise: boolean;
  classical: ClassicalSummary | null;
  status: FileStatus;
  generatedAt: string;
  coypuVersion: string;
  projectTitle: string;
  sourceCrs: string;
  vehicleNames: string[];
  warnings: string[];
}

// Statuses COYPU records against a vehicle of the classical simulation, named like the scenario matrix statuses
const classicalWarningStatus = new Map([["profileNotCertified", "notCertified"], ["zeroSpeedSection", "zeroSpeedSection"], ["train_too_long", "trainTooLong"], ["noTrackData", "noTrackData"]]);

// Storage keys of the speed profile of each tier, used when a project does not state its active tier
const profileStorageKeys: Record<TierKey, string> = { TTP: "stationSpeedLimits,speedLimits", 100: "stationSpeed100,speedLimits100", 130: "stationSpeed130,speedLimits130", 150: "stationSpeed150,speedLimits150", K: "stationSpeedK,speedLimitsK" };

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

// Selection keys of the vehicles of one file: the first vehicle of a baseline class takes the class, every other vehicle its name
export function vehicleKeysOf(names: ReadonlyMap<number, string>, aliases: Record<string, string[]>): Map<number, { vehicleClass: VehicleClass; vehicleKey: VehicleKey; vehicleName: string }> {
  const keys = new Map<number, { vehicleClass: VehicleClass; vehicleKey: VehicleKey; vehicleName: string }>();
  const taken = new Set<VehicleClass>();
  for (const [vehicleIndex, rawName] of [...names].sort((left, right) => left[0] - right[0])) {
    const vehicleName = rawName.trim() || `#${vehicleIndex + 1}`;
    const vehicleClass = vehicleClassOf(vehicleName, aliases);
    const isClassKey = vehicleClass !== "other" && !taken.has(vehicleClass);
    if (isClassKey) taken.add(vehicleClass);
    keys.set(vehicleIndex, { vehicleClass, vehicleKey: isClassKey ? vehicleClass : `${vehicleNamePrefix}${vehicleName}`, vehicleName });
  }
  return keys;
}

// Category of the dataset line: a COYPU code, a user-defined name stored with it or alone, or an object with code, name and colour
function categoryOfLine(line: KartoDataset["line"]): { category: LineCategory; color: string | null } {
  const stored = line.lineCategory;
  if (stored && typeof stored === "object" && !Array.isArray(stored)) {
    const fields = stored as Record<string, unknown>;
    return { category: categoryFromCoypu(fields["code"] ?? fields["key"] ?? fields["id"] ?? "custom", fields["label"] ?? fields["name"] ?? ""), color: storedCategoryColor(fields["color"] ?? line.lineCategoryColor) };
  }
  return { category: categoryFromCoypu(stored, line.lineCategoryLabel ?? line.lineCategoryName ?? line.customLineCategory), color: storedCategoryColor(line.lineCategoryColor) };
}

// File status from the status of the scenario matrix COYPU stored
function statusOf(travelTimesStatus: string): FileStatus {
  if (travelTimesStatus === "ok") return "ok";
  if (travelTimesStatus === "stale") return "stale";
  return "missing";
}

// Tier of the classical simulation: the active tier of the project, else the speed profile of the first vehicle, else V150
function classicalTierOf(project: ProjectExtract): TierKey {
  if (tierKeys.includes(project.activeProfileKey as TierKey)) return project.activeProfileKey as TierKey;
  const plot = project.vehicles[0]?.speedLimitPlot.join(",") ?? "";
  return (tierKeys.find((tier) => profileStorageKeys[tier] === plot) ?? "150") as TierKey;
}

// Dataset stop a stored stop row refers to: same name nearest by stationing, else the nearest stop within 50 m
function matchStop(row: StopRow, stops: readonly SourceStop[], enteredKm: ReadonlyMap<string, number>): SourceStop | undefined {
  const distance = (stop: SourceStop) => Math.min(Math.abs(stop.stationingKm - row.stationKm), Math.abs((enteredKm.get(stop.stopId) ?? stop.stationingKm) - row.stationKm));
  const named = stops.filter((stop) => stop.stopName === row.name);
  const pool = named.length > 0 ? named : stops.filter((stop) => distance(stop) <= 0.05);
  return [...pool].sort((left, right) => distance(left) - distance(right))[0];
}

// Caption of a stop as COYPU writes it: its name, or its stationing when it has none
function stopCaption(stop: RunStop): string {
  return stop.name.trim() || stop.stationKm.toFixed(3);
}

// Scheduled leg, scheduled dwell at its end stop and highest speed of every leg, the destination of the run has no dwell
function scheduledLegs(legs: ReadonlyArray<Omit<TravelLeg, "scheduledRunS" | "scheduledDwellAtToS">>, scheduled: ScheduledTimes | null): TravelLeg[] {
  return legs.map((leg, index) => ({ ...leg, scheduledRunS: scheduled?.scheduledLegsS[index] ?? null, scheduledDwellAtToS: index < legs.length - 1 ? scheduled?.scheduledDwellsS[index] ?? null : null }));
}

// Matrix scenario of one dataset scenario: the unrounded legs of the project when they belong to the same cell, scheduled with the COYPU rules
function matrixScenario(scenario: KartoDataset["travelTimes"]["scenarios"][number], cell: MatrixCell | undefined, scheduleSettings: unknown, vehicle: { vehicleClass: VehicleClass; vehicleKey: VehicleKey; vehicleName: string }): TravelScenario | null {
  const tier = scenario.profileKey as TierKey;
  const pattern = scenario.patternKey as PatternKey;
  const direction = scenario.direction as DirectionKey;
  if (!tierKeys.includes(tier) || !patternKeys.includes(pattern) || (direction !== "forward" && direction !== "reverse")) return null;
  const isPrecise = cell !== undefined && cell.status === scenario.status && cell.sections.length === scenario.sections.length;
  let legs: TravelLeg[];
  let rawOriginDestS = scenario.rawOriginDestS;
  let scheduledOriginDestS = scenario.scheduledOriginDestS;
  let isLegRoundingRelaxed = scenario.isLegRoundingRelaxed ?? false;
  let rawTotalRunS = scenario.rawTotalRunS ?? null;
  if (isPrecise) {
    const scheduled = cell.status === "ok" ? scheduleLegs(cell.sections, cell.patternKey, scheduleSettings) : null;
    legs = scheduledLegs(cell.sections, scheduled);
    rawOriginDestS = cell.rawOriginDestS;
    scheduledOriginDestS = scheduled?.scheduledOriginDestS ?? null;
    isLegRoundingRelaxed = scheduled?.isLegRoundingRelaxed ?? false;
    rawTotalRunS = cell.rawTotalRunS;
  } else {
    const stored = scenario.sections.map((section) => ({
      fromStopId: section.fromStopId,
      toStopId: section.toStopId,
      fromStationingKm: section.fromStationingKm ?? 0,
      toStationingKm: section.toStationingKm ?? 0,
      lengthKm: section.lengthKm ?? 0,
      rawRunS: section.rawRunS,
      dwellAtToS: section.dwellAtToS ?? 0,
      maxSpeedKmh: section.maxSpeedKmh ?? null,
    }));
    // A COYPU that keeps every leg and dwell on the rounding step stores its scheduled dwells, older datasets are scheduled again from their raw times
    if (scenario.sections.length > 0 && scenario.sections.every((section) => section.scheduledDwellAtToS !== undefined)) {
      legs = stored.map((leg, index) => ({ ...leg, scheduledRunS: scenario.sections[index]?.scheduledRunS ?? null, scheduledDwellAtToS: scenario.sections[index]?.scheduledDwellAtToS ?? null }));
    } else {
      const scheduled = scenario.status === "ok" ? scheduleLegs(stored, pattern, scheduleSettings) : null;
      legs = scheduledLegs(stored, scheduled);
      scheduledOriginDestS = scheduled?.scheduledOriginDestS ?? null;
      isLegRoundingRelaxed = scheduled?.isLegRoundingRelaxed ?? false;
    }
  }
  return {
    scenarioKey: `matrix|${tier}|${vehicle.vehicleKey}|${pattern}|${direction}`,
    source: "matrix",
    tier,
    vehicleClass: vehicle.vehicleClass,
    vehicleKey: vehicle.vehicleKey,
    vehicleIndex: scenario.vehicleIndex,
    vehicleName: vehicle.vehicleName,
    pattern,
    direction,
    status: scenario.status,
    directionLabel: scenario.directionLabel ?? "",
    originStopId: scenario.originStopId,
    destinationStopId: scenario.destinationStopId,
    rawTotalRunS,
    rawOriginDestS,
    scheduledOriginDestS,
    isLegRoundingRelaxed,
    legs,
  };
}

// Classical simulation results of every vehicle, derived from the stored distance and time samples exactly like the COYPU statistics
function classicalScenarios(project: ProjectExtract, stops: readonly SourceStop[], enteredKm: ReadonlyMap<string, number>, vehicleKeys: ReturnType<typeof vehicleKeysOf>): TravelScenario[] {
  const rows = project.simulatedStopRows.length > 0 ? project.simulatedStopRows : project.stopRows;
  const runStops: RunStop[] = rows.map((row) => ({ stationKm: row.stationKm, dwellS: row.dwellS, name: row.name, stopId: matchStop(row, stops, enteredKm)?.stopId ?? "" }));
  const activeKm = new Map(stops.map((stop) => [stop.stopId, stop.stationingKm]));
  const tier = classicalTierOf(project);
  const pattern = normalizePatternKey(project.activeStopPattern);
  const scenarios: TravelScenario[] = [];
  for (const run of project.runs) {
    const vehicle = vehicleKeys.get(run.vehicleIndex) ?? { vehicleClass: "other" as VehicleClass, vehicleKey: `${vehicleNamePrefix}#${run.vehicleIndex + 1}`, vehicleName: `#${run.vehicleIndex + 1}` };
    const settings: ProjectVehicle | undefined = project.vehicles[run.vehicleIndex];
    const direction: DirectionKey = run.stationsM.length > 0 ? (runDirectionSign(run.stationsM) < 0 ? "reverse" : "forward") : project.isRunReversed ? "reverse" : "forward";
    const ordered = orderStopsForRun(runStops, run.stationsM);
    const details = computeTravelTimeSectionDetails(run.stationsM, run.timesS, ordered);
    const status = run.warning ? classicalWarningStatus.get(run.warning) ?? run.warning : run.stationsM.length === 0 ? "noTrackData" : ordered.length < 2 ? "tooFewStops" : "ok";
    const scheduled = status === "ok" ? scheduleLegs(details.legs.map((leg) => ({ rawRunS: leg.runTimeS, dwellAtToS: leg.dwellAtToS, lengthKm: leg.lengthKm })), pattern, project.scheduleSettings) : null;
    const legs = status === "ok" ? scheduledLegs(details.legs.map((leg) => ({
      fromStopId: leg.fromStop.stopId,
      toStopId: leg.toStop.stopId,
      fromStationingKm: activeKm.get(leg.fromStop.stopId) ?? leg.fromStationKm,
      toStationingKm: activeKm.get(leg.toStop.stopId) ?? leg.toStationKm,
      lengthKm: leg.lengthKm,
      rawRunS: leg.runTimeS,
      dwellAtToS: leg.dwellAtToS,
      maxSpeedKmh: legMaxSpeedKmh(run.stationsM, run.speedsMs, leg.fromStationKm, leg.toStationKm),
    })), scheduled) : [];
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    const customLabel = settings?.directionLabels[direction] ?? "";
    scenarios.push({
      scenarioKey: `classical|${vehicle.vehicleKey}`,
      source: "classical",
      tier,
      vehicleClass: vehicle.vehicleClass,
      vehicleKey: vehicle.vehicleKey,
      vehicleIndex: run.vehicleIndex,
      vehicleName: vehicle.vehicleName,
      pattern,
      direction,
      status,
      directionLabel: customLabel || (first && last ? `${stopCaption(first)} → ${stopCaption(last)}` : ""),
      originStopId: first?.stopId || null,
      destinationStopId: last?.stopId || null,
      rawTotalRunS: status === "ok" && run.timesS.length > 0 ? (run.timesS[run.timesS.length - 1] as number) : null,
      rawOriginDestS: status === "ok" ? details.originDestTimeS : null,
      scheduledOriginDestS: scheduled?.scheduledOriginDestS ?? null,
      isLegRoundingRelaxed: scheduled?.isLegRoundingRelaxed ?? false,
      legs,
    });
  }
  return scenarios;
}

// Build the line source of one dataset and its optional project extract, dropping samples and stops without coordinates
export function buildLineSource(fileName: string, dataset: KartoDataset, aliases: Record<string, string[]>, project: ProjectExtract | null = null, projectError = ""): LineSource {
  const warnings: string[] = projectError ? [`${fileName}: ${projectError}`] : [];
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
  const enteredKm = new Map<string, number>();
  for (const stop of dataset.stops) {
    const stationingKm = stop.activeStationingKm ?? stop.stationingKm;
    if (stop.lat === null || stop.lon === null || stationingKm === null) {
      warnings.push(`${fileName}: stop ${stop.stopName} has no coordinates and is skipped`);
      continue;
    }
    if (stop.stationingKm !== null) enteredKm.set(stop.stopId, stop.stationingKm);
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
  const names = new Map<number, string>(dataset.vehicles.map((vehicle) => [vehicle.vehicleIndex, vehicle.vehicleName]));
  for (const scenario of dataset.travelTimes.scenarios) if (!names.has(scenario.vehicleIndex)) names.set(scenario.vehicleIndex, scenario.vehicleName);
  for (const run of project?.runs ?? []) if (!names.has(run.vehicleIndex)) names.set(run.vehicleIndex, project?.vehicles[run.vehicleIndex]?.name ?? "");
  const vehicleKeys = vehicleKeysOf(names, aliases);
  const scheduleSettings = project?.scheduleSettings ?? dataset.travelTimes.scheduleSettings ?? null;
  const cells = new Map((project?.matrixCells ?? []).map((cell) => [`${cell.profileKey}|${cell.vehicleIndex}|${cell.patternKey}|${cell.direction}`, cell]));
  const scenarios: TravelScenario[] = [];
  for (const scenario of dataset.travelTimes.scenarios) {
    const vehicle = vehicleKeys.get(scenario.vehicleIndex) as { vehicleClass: VehicleClass; vehicleKey: VehicleKey; vehicleName: string };
    const built = matrixScenario(scenario, cells.get(`${scenario.profileKey}|${scenario.vehicleIndex}|${scenario.patternKey}|${scenario.direction}`), scheduleSettings, vehicle);
    if (built) scenarios.push(built);
  }
  const isPrecise = scenarios.length > 0 && cells.size > 0;
  const classical = project ? classicalScenarios(project, stops, enteredKm, vehicleKeys) : [];
  scenarios.push(...classical);
  scenarios.sort((left, right) => (left.scenarioKey < right.scenarioKey ? -1 : left.scenarioKey > right.scenarioKey ? 1 : 0));
  const classicalOk = classical.filter((scenario) => scenario.status === "ok");
  const lineCategory = categoryOfLine(dataset.line);
  const lengthKm = dataset.line.lengthKm ?? (centerline.km.length > 0 ? (centerline.km[centerline.km.length - 1] as number) - (centerline.km[0] as number) : 0);
  return {
    fileName,
    lineNumber: dataset.line.lineNumber.trim(),
    lineName: dataset.line.lineName.trim(),
    category: lineCategory.category,
    categoryColor: lineCategory.color,
    lengthKm,
    centerline,
    stops,
    scenarios,
    scheduleSettings: scheduleSettings ? normalizeScheduleSettings(scheduleSettings) : null,
    travelTimesStatus: dataset.travelTimes.status,
    travelTimesEvaluatedAt: dataset.travelTimes.evaluatedAt ?? "",
    isPrecise,
    classical: classical.length > 0 ? { runCount: classicalOk.length, tier: (classical[0] as TravelScenario).tier, pattern: (classical[0] as TravelScenario).pattern, direction: (classical[0] as TravelScenario).direction } : null,
    status: statusOf(dataset.travelTimes.status),
    generatedAt: dataset.generatedAt,
    coypuVersion: dataset.application.version,
    projectTitle: dataset.line.projectTitle ?? "",
    sourceCrs: dataset.crs.source,
    vehicleNames: [...vehicleKeys.values()].map((vehicle) => vehicle.vehicleName),
    warnings,
  };
}
