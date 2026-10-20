// Builds assets/basemap/basemap.json from open data: generalized per level of detail and stored in WGS84
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BasemapFeature, BasemapLayerKey } from "../src/core/model/types.ts";

const codeRoot = fileURLToPath(new URL("..", import.meta.url));
const outputPath = resolve(codeRoot, "assets/basemap/basemap.json");
const require = createRequire(import.meta.url);
const mapshaper = require("mapshaper") as { applyCommands: (commands: string, input?: Record<string, string>) => Promise<Record<string, string>> };

interface LayerSettings {
  kind: "polygon" | "line";
  intervalsM: [number | null, number, number];
}

interface StoredLayer {
  key: BasemapLayerKey;
  kind: "polygon" | "line";
  source: string;
  lods: Record<"lod1" | "lod2" | "lod3", Array<{ name: string; code: string; parts: number[][] }>>;
}

interface StoredBasemap {
  version: number;
  layers: StoredLayer[];
}

const layerSettings: Record<BasemapLayerKey, LayerSettings> = {
  border: { kind: "polygon", intervalsM: [500, 120, 30] },
  regions: { kind: "polygon", intervalsM: [700, 150, 40] },
  municipalities: { kind: "polygon", intervalsM: [null, 120, 30] },
  rivers: { kind: "line", intervalsM: [600, 150, 40] },
  highways: { kind: "line", intervalsM: [600, 150, 40] },
};

const defaultSources: Partial<Record<BasemapLayerKey, { filePath: string; commands: string; label: string; nameField: string; codeField: string }>> = {
  border: {
    filePath: resolve(codeRoot, "node_modules/world-atlas/countries-10m.json"),
    commands: "-target countries -filter 'name == \"Czechia\"' -each 'name=\"Česko\", code=\"CZ\"'",
    label: "Natural Earth 1:10m (public domain)",
    nameField: "name",
    codeField: "code",
  },
  regions: {
    filePath: resolve(codeRoot, "node_modules/@geo-insight/data/dist/assets/adm1/203.json"),
    commands: "-each 'code=iso'",
    label: "Natural Earth admin-1 (public domain)",
    nameField: "name",
    codeField: "code",
  },
};

// Value of a --name option from the command line
function optionValue(optionName: string): string | undefined {
  const index = process.argv.indexOf(`--${optionName}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

// Round a coordinate to five decimals, about one metre, keeping the output compact and stable
function roundCoordinate(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

// Flatten GeoJSON geometry into parts of interleaved longitude and latitude values
function geometryParts(geometry: { type: string; coordinates: unknown } | null): number[][] {
  if (!geometry) return [];
  const flatten = (ring: number[][]): number[] => ring.flatMap((point) => [roundCoordinate(point[0] as number), roundCoordinate(point[1] as number)]);
  const coordinates = geometry.coordinates as never;
  switch (geometry.type) {
    case "Polygon": return (coordinates as number[][][]).map(flatten);
    case "MultiPolygon": return (coordinates as number[][][][]).flatMap((polygon) => polygon.map(flatten));
    case "LineString": return [flatten(coordinates as number[][])];
    case "MultiLineString": return (coordinates as number[][][]).map(flatten);
    default: return [];
  }
}

// Run mapshaper on one input and return generalized features for one interval
async function generalize(filePath: string, preCommands: string, settings: LayerSettings, intervalM: number, nameField: string, codeField: string): Promise<BasemapFeature[]> {
  const projection = /\.(shp|json|geojson)$/i.test(filePath) && existsSync(filePath.replace(/\.shp$/i, ".prj")) ? "-proj wgs84" : "";
  const keepShapes = settings.kind === "polygon" ? "keep-shapes" : "";
  const commands = `-i '${filePath}' encoding=utf8 ${preCommands} ${projection} -simplify interval=${intervalM} ${keepShapes} -filter-slivers -o format=geojson precision=0.00001 out.json`;
  const result = await mapshaper.applyCommands(commands);
  const collection = JSON.parse(result["out.json"] as string) as { features: Array<{ properties: Record<string, unknown> | null; geometry: { type: string; coordinates: unknown } | null }> };
  return collection.features
    .map((feature) => ({
      name: String(feature.properties?.[nameField] ?? ""),
      code: String(feature.properties?.[codeField] ?? ""),
      parts: geometryParts(feature.geometry).filter((part) => part.length >= 4),
    }))
    .filter((feature) => feature.parts.length > 0)
    .sort((left, right) => (left.code + left.name < right.code + right.name ? -1 : left.code + left.name > right.code + right.name ? 1 : 0));
}

// Build one layer with all three levels of detail
async function buildLayer(key: BasemapLayerKey, filePath: string, preCommands: string, label: string, nameField: string, codeField: string): Promise<StoredLayer> {
  const settings = layerSettings[key];
  const lods: StoredLayer["lods"] = { lod1: [], lod2: [], lod3: [] };
  const lodNames = ["lod1", "lod2", "lod3"] as const;
  for (let index = 0; index < 3; index += 1) {
    const intervalM = settings.intervalsM[index];
    if (intervalM === null || intervalM === undefined) continue;
    lods[lodNames[index] as "lod1"] = await generalize(filePath, preCommands, settings, intervalM, nameField, codeField);
  }
  console.log(`${key}: ${lods.lod3.length} features from ${label}`);
  return { key, kind: settings.kind, source: label, lods };
}

// Previously built basemap, so layers can be added one at a time
function readExisting(): StoredBasemap {
  if (!existsSync(outputPath)) return { version: 1, layers: [] };
  return JSON.parse(readFileSync(outputPath, "utf8")) as StoredBasemap;
}

// Czech border polygon as a temporary GeoJSON file, used to clip the approximate starter regions
async function writeBorderClipFile(): Promise<string> {
  const source = defaultSources.border as NonNullable<typeof defaultSources.border>;
  const result = await mapshaper.applyCommands(`-i '${source.filePath}' ${source.commands} -o format=geojson border.json`);
  const clipPath = join(mkdtempSync(join(tmpdir(), "kartoBasemap")), "border.json");
  writeFileSync(clipPath, result["border.json"] as string, "utf8");
  return clipPath;
}

async function main(): Promise<void> {
  const existing = readExisting();
  const layers = new Map(existing.layers.map((layer) => [layer.key, layer]));
  const nameField = optionValue("name-field") ?? "name";
  const codeField = optionValue("code-field") ?? "code";
  const filterExpression = optionValue("filter");
  for (const key of Object.keys(layerSettings) as BasemapLayerKey[]) {
    const userFile = optionValue(key);
    if (userFile) {
      const filePath = resolve(process.cwd(), userFile);
      const preCommands = filterExpression ? `-filter '${filterExpression}'` : "";
      layers.set(key, await buildLayer(key, filePath, preCommands, optionValue("label") ?? userFile.split(/[\\/]/).pop() ?? key, nameField, codeField));
    } else if ((!layers.has(key) || process.argv.includes("--reset-defaults")) && defaultSources[key]) {
      const source = defaultSources[key];
      const commands = key === "regions" ? `${source.commands} -clip '${await writeBorderClipFile()}'` : source.commands;
      layers.set(key, await buildLayer(key, source.filePath, commands, source.label, source.nameField, source.codeField));
    }
  }
  const ordered = (Object.keys(layerSettings) as BasemapLayerKey[]).map((key) => layers.get(key)).filter((layer): layer is StoredLayer => Boolean(layer));
  writeFileSync(outputPath, `${JSON.stringify({ version: 1, layers: ordered })}\n`, "utf8");
  console.log(`written ${outputPath}`);
}

await main();
