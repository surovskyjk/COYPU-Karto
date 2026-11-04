// Shared model of the compiled railway network consumed by the studio, the print page and the embed runtime

// Category of a line: TEN-T, national or regional, a user-defined one written "custom:<name>", or none
export type LineCategory = "tent" | "national" | "regional" | "unspecified" | `custom:${string}`;
export type PatternKey = "Os" | "Sp" | "Ex";
export type VehicleClass = "RS1" | "BEMU" | "Expres" | "other";
export type DirectionKey = "forward" | "reverse";
export type TierKey = "TTP" | "100" | "130" | "150" | "K";
export type TimeMetric = "raw" | "scheduled";
export type ScenarioSource = "matrix" | "classical";

// Vehicle selection: one of the baseline classes, or one vehicle by name as "name:<vehicle name>"
export type VehicleKey = string;
export const vehicleNamePrefix = "name:";
export type LodLevel = 1 | 2 | 3;
export type FileStatus = "ok" | "stale" | "missing" | "noDataset" | "invalid";

export const patternKeys: readonly PatternKey[] = ["Os", "Sp", "Ex"];
export const vehicleClasses: readonly VehicleClass[] = ["RS1", "BEMU", "Expres"];
export const tierKeys: readonly TierKey[] = ["TTP", "100", "130", "150", "K"];
export const directionKeys: readonly DirectionKey[] = ["forward", "reverse"];
export const scenarioSources: readonly ScenarioSource[] = ["matrix", "classical"];

// Polyline in display CRS metres with the active chainage of every vertex
export interface ChainedPolyline {
  xs: number[];
  ys: number[];
  kms: number[];
}

// One stop of one line, joined to a merged network station
export interface LineStop {
  stopId: string;
  stationId: string;
  stopName: string;
  stationingKm: number;
  dwellTimeS: number;
  stopInOs: boolean;
  stopInSp: boolean;
  stopInEx: boolean;
}

// One leg between consecutive stops of a scenario exactly as COYPU computed it, with the scheduled dwell at its end stop and the highest simulated speed
export interface TravelLeg {
  fromStopId: string;
  toStopId: string;
  fromStationingKm: number;
  toStationingKm: number;
  lengthKm: number;
  rawRunS: number | null;
  scheduledRunS: number | null;
  dwellAtToS: number;
  scheduledDwellAtToS: number | null;
  maxSpeedKmh: number | null;
}

// One COYPU result: a scenario matrix cell, or the classical simulation of one vehicle with the tier, pattern and direction it ran
export interface TravelScenario {
  scenarioKey: string;
  source: ScenarioSource;
  tier: TierKey;
  vehicleClass: VehicleClass;
  vehicleKey: VehicleKey;
  vehicleIndex: number;
  vehicleName: string;
  pattern: PatternKey;
  direction: DirectionKey;
  status: string;
  directionLabel: string;
  originStopId: string | null;
  destinationStopId: string | null;
  rawTotalRunS: number | null;
  rawOriginDestS: number | null;
  scheduledOriginDestS: number | null;
  isLegRoundingRelaxed: boolean;
  legs: TravelLeg[];
}

// Recovery margins and rounding COYPU applied to the scheduled times of one line
export interface ScheduleSettings {
  recoveryMargins: Record<string, { percent: number; minutesPer100Km: number; fixedMinutes: number }>;
  roundingStepMin: number;
  roundingMode: string;
}

// Karto-side attributes of one line that COYPU does not carry, edited in the lines table
export interface LineAttributes {
  electrified: boolean;
  narrowGauge: boolean;
}

// One railway line compiled from one .coypu file
export interface NetworkLine {
  lineId: string;
  lineNumber: string;
  lineName: string;
  category: LineCategory;
  categoryColor: string | null;
  lengthKm: number;
  sourceFile: string;
  status: FileStatus;
  travelTimesStatus: string;
  generatedAt: string;
  coypuVersion: string;
  geometry: Record<"lod1" | "lod2" | "lod3", ChainedPolyline>;
  stops: LineStop[];
  scenarios: TravelScenario[];
  scheduleSettings: ScheduleSettings | null;
  tiers: TierKey[];
  electrified: boolean;
  narrowGauge: boolean;
}

// One merged station, possibly served by several lines
export interface NetworkStation {
  stationId: string;
  name: string;
  x: number;
  y: number;
  municipalityName: string;
  population: number | null;
  lineIds: string[];
  isJunction: boolean;
  isExStop: boolean;
  isSpStop: boolean;
  hubRank: number;
}

// Local cartographic properties of the display CRS sampled on a regular grid over the network extent
export interface CrsGrid {
  minX: number;
  minY: number;
  stepX: number;
  stepY: number;
  columns: number;
  rows: number;
  convergenceDeg: number[];
  scaleFactor: number[];
}

// Display coordinate system descriptor
export interface CrsInfo {
  code: string;
  name: string;
  grid: CrsGrid;
}

export interface Bbox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

// Per-file row of the studio lines table: dataset summary, file metadata and Karto attributes
export interface FileReport {
  fileName: string;
  lineId: string;
  status: FileStatus;
  lineNumber: string;
  lineName: string;
  category: LineCategory | "";
  lengthKm: number | null;
  stopCounts: { os: number; sp: number; ex: number };
  tiers: TierKey[];
  vehicleNames: string[];
  message: string;
  scenarioCount: number;
  okScenarioCount: number;
  classicalRunCount: number;
  classicalScenario: string;
  isPrecise: boolean;
  generatedAt: string;
  travelTimesStatus: string;
  travelTimesEvaluatedAt: string;
  coypuVersion: string;
  projectTitle: string;
  sourceCrs: string;
  fileSizeBytes: number;
  modifiedAt: string;
  addedAt: string;
  contentChangedAt: string;
  electrified: boolean;
  narrowGauge: boolean;
}

// Complete network ready for rendering in one display CRS
export interface CompiledNetwork {
  formatVersion: number;
  crs: CrsInfo;
  bbox: Bbox;
  countryBbox: Bbox;
  lines: NetworkLine[];
  stations: NetworkStation[];
  files: FileReport[];
  warnings: string[];
  dataDate: string;
  coypuVersions: string[];
  contentHash: string;
}

// Basemap layer feature: a set of rings or paths in display CRS metres, rank 1 is the most important
export interface BasemapFeature {
  name: string;
  code: string;
  rank: number;
  parts: number[][];
}

export type BasemapLayerKey = "border" | "regions" | "districts" | "municipalities" | "rivers" | "highways";
export const basemapLayerKeys: readonly BasemapLayerKey[] = ["border", "regions", "districts", "municipalities", "rivers", "highways"];

// Basemap layer with geometry per level of detail, empty when the layer was never built
export interface BasemapLayer {
  key: BasemapLayerKey;
  kind: "polygon" | "line";
  source: string;
  lods: Record<"lod1" | "lod2" | "lod3", BasemapFeature[]>;
}

export interface ProjectedBasemap {
  crsCode: string;
  layers: BasemapLayer[];
  sources: string[];
}
