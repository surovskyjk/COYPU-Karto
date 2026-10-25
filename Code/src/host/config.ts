// Loads the committed default configuration merged with the optional untracked karto.local.json overrides
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { LineCategory } from "../core/model/types.ts";
import { layersVersion } from "../core/render/styles.ts";
import type { ScenarioState } from "../core/scenarioResolver.ts";

export const codeRoot = fileURLToPath(new URL("../..", import.meta.url));
const defaultConfigPath = resolve(codeRoot, "config/karto.config.json");
const localConfigPath = process.env["KARTO_LOCAL_CONFIG"] ?? resolve(codeRoot, "config/karto.local.json");
const vehicleAliasPath = resolve(codeRoot, "config/vehicleAliases.json");

export interface NetworkSettings {
  stationMergeDistanceM: number;
  hubPopulationRank3: number;
  hubPopulationRank2: number;
  uncategorizedAs: LineCategory;
  simplifyToleranceM: { lod1: number; lod2: number; lod3: number };
}

export interface LodSettings {
  lod1MinScaleDenominator: number;
  lod3MaxScaleDenominator: number;
}

export interface KartoConfig {
  author: string;
  language: string;
  crsCode: string;
  dataFolder: string;
  exportFolder: string;
  browserPath: string;
  network: NetworkSettings;
  lod: LodSettings;
  scenario: Omit<ScenarioState, "lineOverrides" | "hiddenLineIds" | "visibleCategories">;
  display: { colorMode: string; layers: Record<string, boolean>; layersVersion?: number; viewMode: string; showTimesInNetwork: boolean };
  export: { htmlBudgetKb: number };
}

type JsonObject = Record<string, unknown>;

// Merge plain objects recursively, arrays and scalars of the override replace the base
function deepMerge(base: JsonObject, override: JsonObject): JsonObject {
  const merged: JsonObject = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const baseValue = merged[key];
    if (value && typeof value === "object" && !Array.isArray(value) && baseValue && typeof baseValue === "object" && !Array.isArray(baseValue)) {
      merged[key] = deepMerge(baseValue as JsonObject, value as JsonObject);
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

// Read a JSON file into an object, returning an empty object when it is missing
function readJsonObject(filePath: string): JsonObject {
  if (!existsSync(filePath)) return {};
  return JSON.parse(readFileSync(filePath, "utf8")) as JsonObject;
}

// Local overrides with layer choices saved before the current layer set dropped, so new layers start with their defaults
function currentLocalOverrides(): JsonObject {
  const local = readJsonObject(localConfigPath);
  const display = local["display"] as JsonObject | undefined;
  if (!display || display["layersVersion"] === layersVersion) return local;
  const current = { ...display };
  delete current["layers"];
  return { ...local, display: current };
}

// Effective configuration of this installation, the export folder can be redirected by KARTO_EXPORT_FOLDER
export function loadConfig(): KartoConfig {
  const config = deepMerge(readJsonObject(defaultConfigPath), currentLocalOverrides()) as unknown as KartoConfig;
  const exportOverride = process.env["KARTO_EXPORT_FOLDER"];
  return exportOverride ? { ...config, exportFolder: exportOverride } : config;
}

// Persist user overrides into the untracked karto.local.json, which never holds credentials
export function saveLocalOverrides(overrides: JsonObject): KartoConfig {
  const merged = deepMerge(readJsonObject(localConfigPath), overrides);
  writeFileSync(localConfigPath, `${JSON.stringify(merged, null, 2)}\n`, "utf8");
  return loadConfig();
}

// Absolute path of a configured folder, relative paths resolve against the Code folder
export function resolveConfiguredPath(configuredPath: string): string {
  return isAbsolute(configuredPath) ? configuredPath : resolve(codeRoot, configuredPath);
}

// Vehicle name aliases per vehicle class
export function loadVehicleAliases(): Record<string, string[]> {
  return readJsonObject(vehicleAliasPath) as Record<string, string[]>;
}
