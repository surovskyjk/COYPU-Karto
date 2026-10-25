// Extracts the unrounded scenario matrix and the classical simulation results from the project.json of a .coypu archive
import { JsonCapture } from "./jsonCapture.ts";
import type { JsonPath } from "./jsonCapture.ts";

export const projectEntryName = "project.json";

export interface MatrixSection {
  fromStopId: string;
  toStopId: string;
  fromStationingKm: number;
  toStationingKm: number;
  lengthKm: number;
  rawRunS: number | null;
  dwellAtToS: number;
  maxSpeedKmh: number | null;
}

// One scenario matrix cell exactly as COYPU keeps it in memory, before the Karto dataset rounds it to tenths of a second
export interface MatrixCell {
  profileKey: string;
  vehicleIndex: number;
  vehicleName: string;
  patternKey: string;
  direction: string;
  status: string;
  rawTotalRunS: number | null;
  rawOriginDestS: number | null;
  originStopId: string | null;
  destinationStopId: string | null;
  sections: MatrixSection[];
}

export interface StopRow {
  stationKm: number;
  dwellS: number;
  name: string;
}

export interface ProjectVehicle {
  name: string;
  speedLimitPlot: string[];
  directionLabels: { forward: string; reverse: string };
}

// Distance, time and speed samples of one vehicle of the classical simulation, with the warning COYPU recorded for it
export interface ClassicalRun {
  vehicleIndex: number;
  stationsM: number[];
  timesS: number[];
  speedsMs: number[];
  warning: string | null;
}

export interface ProjectExtract {
  matrixCells: MatrixCell[] | null;
  scheduleSettings: unknown;
  activeProfileKey: string | null;
  activeStopPattern: string;
  isRunReversed: boolean;
  stopRows: StopRow[];
  simulatedStopRows: StopRow[];
  vehicles: ProjectVehicle[];
  runs: ClassicalRun[];
}

// Most vehicles a COYPU project holds (vehicle_catalog.MAX_VEHICLES)
const maxVehicles = 5;

const dataStorageKeys = new Set(["num_vehicles", "activeProfileKey", "simulatedTrainStops", "scenarioMatrix"]);
const settingsKeys = new Set(["vehicles", "runReversed", "activeStopPattern", "trainStops", "scheduleSettings"]);
const kinematicsKey = /^kinematics(StationM|TimeS|SpeedM|Warning)_\d+$/;

// True for the parts of project.json that hold travel times or the settings they were computed with
export function isTravelTimePath(path: JsonPath): boolean {
  const [section, group, key] = path;
  if (path.length === 2) return section === "stopsData" && (group === "trainStops" || group === "activeStopPattern");
  if (path.length !== 3 || typeof key !== "string") return false;
  if (section === "calculationCache" && group === "dataStorage") return dataStorageKeys.has(key) || kinematicsKey.test(key);
  return section === "vehicleConfiguration" && group === "settingsData" && settingsKeys.has(key);
}

// Plain numbers of a stored array, numpy arrays are wrapped by COYPU into an object with their values
export function numbersOf(value: unknown): number[] {
  const values = value && typeof value === "object" && !Array.isArray(value) && (value as Record<string, unknown>)["__ndarray__"] ? (value as Record<string, unknown>)["values"] : value;
  return Array.isArray(values) ? values.map((item) => (typeof item === "number" ? item : Number.NaN)) : [];
}

// Stop rows of a stored trainStops list: stationing in kilometres, dwell in seconds and name, unreadable rows skipped
function stopRowsOf(value: unknown): StopRow[] {
  const rows = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>)["values"] : value;
  if (!Array.isArray(rows)) return [];
  const result: StopRow[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const stationKm = Number(row[0]);
    const dwellS = Number(row[1]);
    if (!Number.isFinite(stationKm) || !Number.isFinite(dwellS)) continue;
    result.push({ stationKm, dwellS, name: row.length > 2 ? String(row[2]) : "" });
  }
  return result;
}

// Number or null of a stored value
function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

// Matrix cells of a stored scenario matrix, null when no matrix was run
function matrixCellsOf(value: unknown): MatrixCell[] | null {
  const cells = value && typeof value === "object" ? (value as Record<string, unknown>)["cells"] : null;
  if (!Array.isArray(cells) || cells.length === 0) return null;
  return cells.map((raw) => {
    const cell = raw as Record<string, unknown>;
    const sections = Array.isArray(cell["sections"]) ? (cell["sections"] as Array<Record<string, unknown>>) : [];
    return {
      profileKey: String(cell["profileKey"] ?? ""),
      vehicleIndex: Number(cell["vehicleIndex"] ?? 0),
      vehicleName: String(cell["vehicleName"] ?? ""),
      patternKey: String(cell["patternKey"] ?? ""),
      direction: String(cell["direction"] ?? ""),
      status: String(cell["status"] ?? ""),
      rawTotalRunS: numberOrNull(cell["rawTotalRunS"]),
      rawOriginDestS: numberOrNull(cell["rawOriginDestS"]),
      originStopId: typeof cell["originStopId"] === "string" ? cell["originStopId"] : null,
      destinationStopId: typeof cell["destinationStopId"] === "string" ? cell["destinationStopId"] : null,
      sections: sections.map((section) => ({
        fromStopId: String(section["fromStopId"] ?? ""),
        toStopId: String(section["toStopId"] ?? ""),
        fromStationingKm: Number(section["fromStationingKm"] ?? 0),
        toStationingKm: Number(section["toStationingKm"] ?? 0),
        lengthKm: Number(section["lengthKm"] ?? 0),
        rawRunS: numberOrNull(section["rawRunS"]),
        dwellAtToS: Number(section["dwellAtToS"] ?? 0),
        maxSpeedKmh: numberOrNull(section["maxSpeedKmh"]),
      })),
    };
  });
}

// Display name of a vehicle from its parameter row, as COYPU's vehicleDisplayName reads it
function vehicleOf(raw: unknown): ProjectVehicle {
  const vehicle = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const parameters = vehicle["trainParam"];
  const firstRow = Array.isArray(parameters) ? parameters[0] : null;
  const name = Array.isArray(firstRow) && firstRow.length > 0 ? String(firstRow[0]).trim() : "";
  const labels = vehicle["directionLabels"] && typeof vehicle["directionLabels"] === "object" ? (vehicle["directionLabels"] as Record<string, unknown>) : {};
  const speedLimitPlot = Array.isArray(vehicle["speedLimitPlot"]) ? (vehicle["speedLimitPlot"] as unknown[]).map(String) : [];
  return { name, speedLimitPlot, directionLabels: { forward: String(labels["forward"] ?? "").trim(), reverse: String(labels["reverse"] ?? "").trim() } };
}

// Turn the captured values of project.json into the travel time extract
export function projectExtractOf(captured: ReadonlyMap<string, unknown>): ProjectExtract {
  const storage = (key: string) => captured.get(`calculationCache/dataStorage/${key}`);
  const settings = (key: string) => captured.get(`vehicleConfiguration/settingsData/${key}`);
  const vehicles = Array.isArray(settings("vehicles")) ? (settings("vehicles") as unknown[]).map(vehicleOf) : [];
  const vehicleCount = Math.min(Math.max(1, Math.trunc(Number(storage("num_vehicles") ?? 1)) || 1), maxVehicles);
  const runs: ClassicalRun[] = [];
  for (let vehicleIndex = 0; vehicleIndex < vehicleCount; vehicleIndex += 1) {
    const stationsM = numbersOf(storage(`kinematicsStationM_${vehicleIndex}`));
    const timesS = numbersOf(storage(`kinematicsTimeS_${vehicleIndex}`));
    const speedsMs = numbersOf(storage(`kinematicsSpeedM_${vehicleIndex}`));
    const warning = storage(`kinematicsWarning_${vehicleIndex}`);
    const hasSamples = stationsM.length > 0 && stationsM.length === timesS.length;
    if (!hasSamples && typeof warning !== "string") continue;
    runs.push({ vehicleIndex, stationsM: hasSamples ? stationsM : [], timesS: hasSamples ? timesS : [], speedsMs: hasSamples && speedsMs.length === stationsM.length ? speedsMs : [], warning: typeof warning === "string" && warning ? warning : null });
  }
  const storedStops = captured.get("stopsData/trainStops") ?? settings("trainStops");
  const activeProfileKey = storage("activeProfileKey");
  return {
    matrixCells: matrixCellsOf(storage("scenarioMatrix")),
    scheduleSettings: settings("scheduleSettings") ?? null,
    activeProfileKey: typeof activeProfileKey === "string" ? activeProfileKey : null,
    activeStopPattern: String(captured.get("stopsData/activeStopPattern") ?? settings("activeStopPattern") ?? "Os"),
    isRunReversed: settings("runReversed") === true,
    stopRows: stopRowsOf(storedStops),
    simulatedStopRows: stopRowsOf(storage("simulatedTrainStops")),
    vehicles,
    runs,
  };
}

// Scanner of project.json for the travel time extract, fed chunk by chunk while the entry inflates
export function createProjectScanner(): JsonCapture {
  return new JsonCapture(isTravelTimePath, 3);
}
