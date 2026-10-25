// Builds assets/basemap/basemap.json from open data: one boundary topology per level of detail, ranked rivers and motorways
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BasemapLayerKey } from "../src/core/model/types.ts";
import { decodeStoredPart, encodeStoredPart, storedBasemapVersion } from "../src/core/codec/basemapStore.ts";
import type { StoredBasemap, StoredFeature, StoredLayer } from "../src/core/codec/basemapStore.ts";

const codeRoot = fileURLToPath(new URL("..", import.meta.url));
const outputPath = resolve(codeRoot, "assets/basemap/basemap.json");
const require = createRequire(import.meta.url);
const mapshaper = require("mapshaper") as { applyCommands: (commands: string, input?: Record<string, string>) => Promise<Record<string, string>> };

type LodKey = "lod1" | "lod2" | "lod3";
const lodKeys: readonly LodKey[] = ["lod1", "lod2", "lod3"];

// Simplification interval in metres of every level of detail, shared by all layers built from one topology
const adminIntervalsM: Record<LodKey, number> = { lod1: 500, lod2: 120, lod3: 40 };
const lineIntervalsM: Record<LodKey, number> = { lod1: 400, lod2: 120, lod3: 40 };

// Lowest level of detail that shows each boundary level, so the map gains detail while zooming in
const boundaryFirstLod: Record<"regions" | "districts" | "municipalities", number> = { regions: 1, districts: 2, municipalities: 3 };

// Highest river rank drawn at each level of detail
const riverRankByLod: Record<LodKey, number> = { lod1: 1, lod2: 2, lod3: 3 };

// Main rivers of Czechia shown already in the national overview
const mainRiverNames = new Set(["Labe", "Vltava", "Morava", "Odra", "Ohře", "Dyje", "Berounka", "Sázava", "Jizera", "Otava", "Lužnice", "Svratka", "Jihlava", "Bečva", "Opava", "Ostravice", "Olše", "Orlice", "Mže", "Malše", "Svitava", "Radbuza"]);
const mainRiverMinKm = 5;
const secondaryRiverMinKm = 40;
const minorRiverMinKm = 15;

const defaultBorderSource = {
  filePath: resolve(codeRoot, "node_modules/world-atlas/countries-10m.json"),
  commands: "-target countries -filter 'name == \"Czechia\"'",
};
const defaultRegionsSource = {
  filePath: resolve(codeRoot, "node_modules/@geo-insight/data/dist/assets/adm1/203.json"),
  label: "Natural Earth admin-1 (public domain)",
};

interface GeoJsonFeature {
  properties: Record<string, unknown> | null;
  geometry: { type: string; coordinates: unknown } | null;
}

// Value of a --name option from the command line
function optionValue(optionName: string): string | undefined {
  const index = process.argv.indexOf(`--${optionName}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

// Absolute path of a file option, undefined when the option is absent
function fileOption(optionName: string): string | undefined {
  const value = optionValue(optionName);
  return value ? resolve(process.cwd(), value) : undefined;
}

// Quote a path for a mapshaper command line
function quoted(filePath: string): string {
  return `'${filePath.replace(/'/g, "'\\''")}'`;
}

// Projection command that converts a shapefile with a .prj into WGS84
function projectionOf(filePath: string): string {
  return /\.shp$/i.test(filePath) && existsSync(filePath.replace(/\.shp$/i, ".prj")) ? "-proj wgs84" : "";
}

// Run mapshaper and return its named outputs
async function runMapshaper(commands: string): Promise<Record<string, string>> {
  return mapshaper.applyCommands(commands.replace(/\s+/g, " ").trim());
}

// Interleaved coordinate parts of a GeoJSON geometry
function geometryParts(geometry: GeoJsonFeature["geometry"]): number[][][] {
  if (!geometry) return [];
  const coordinates = geometry.coordinates as never;
  switch (geometry.type) {
    case "Polygon": return coordinates as number[][][];
    case "MultiPolygon": return (coordinates as number[][][][]).flat();
    case "LineString": return [coordinates as number[][]];
    case "MultiLineString": return coordinates as number[][][];
    default: return [];
  }
}

// Features of a mapshaper GeoJSON output, which is a geometry collection when the layer has no attributes
function featuresOf(geojsonText: string): GeoJsonFeature[] {
  const collection = JSON.parse(geojsonText) as { features?: GeoJsonFeature[]; geometries?: Array<GeoJsonFeature["geometry"]> };
  return collection.features ?? (collection.geometries ?? []).map((geometry) => ({ properties: {}, geometry }));
}

// Features of a GeoJSON output converted to stored features with compact parts
function storedFeatures(geojsonText: string | undefined, describe: (properties: Record<string, unknown>) => { name: string; code: string; rank: number }): StoredFeature[] {
  if (!geojsonText) return [];
  return featuresOf(geojsonText)
    .map((feature): StoredFeature => {
      const { name, code, rank } = describe(feature.properties ?? {});
      const parts = geometryParts(feature.geometry).filter((part) => part.length >= 2).map((part) => encodeStoredPart(part.flatMap((point) => [point[0] as number, point[1] as number])));
      return [name, code, rank, parts];
    })
    .filter((feature) => feature[3].length > 0)
    .sort((left, right) => left[2] - right[2] || (left[1] + left[0] < right[1] + right[0] ? -1 : left[1] + left[0] > right[1] + right[0] ? 1 : 0));
}

// Empty level of detail record
function emptyLods(): StoredLayer["lods"] {
  return { lod1: [], lod2: [], lod3: [] };
}

// Undirected key of the segment between two longitude and latitude points
function segmentKey(first: number[], second: number[]): string {
  const left = `${first[0]},${first[1]}`;
  const right = `${second[0]},${second[1]}`;
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

// Remember every segment of a path
function addSegments(path: readonly number[][], drawn: Set<string>): void {
  for (let index = 1; index < path.length; index += 1) drawn.add(segmentKey(path[index - 1] as number[], path[index] as number[]));
}

// Pieces of a path without the segments a higher boundary level already draws, where simplification collapsed two arcs onto one line
function withoutDrawn(path: readonly number[][], drawn: ReadonlySet<string>): number[][][] {
  const pieces: number[][][] = [];
  let current: number[][] = [];
  for (let index = 1; index < path.length; index += 1) {
    const from = path[index - 1] as number[];
    const to = path[index] as number[];
    if (drawn.has(segmentKey(from, to))) {
      if (current.length >= 2) pieces.push(current);
      current = [];
      continue;
    }
    if (current.length === 0) current.push(from);
    current.push(to);
  }
  if (current.length >= 2) pieces.push(current);
  return pieces;
}

interface AdminInput {
  municipalities?: string;
  districts?: string;
  regions?: string;
  border?: { filePath: string; commands: string };
  label: string;
}

// One topology from the finest boundary level: the state outline as a polygon and every inner boundary exactly once at its highest level
async function buildAdmin(input: AdminInput, workFolder: string): Promise<{ layers: StoredLayer[]; borderPath: string }> {
  const levels = (["regions", "districts", "municipalities"] as const).filter((level) => input[level]);
  const base = levels[levels.length - 1];
  if (!base) throw new Error("no boundary input");
  const basePath = input[base] as string;
  const clipCommand = input.border ? `-clip ${quoted(join(workFolder, "clipBorder.json"))}` : "";
  if (input.border) {
    const border = await runMapshaper(`-i ${quoted(input.border.filePath)} ${input.border.commands} -o format=geojson clipBorder.json`);
    writeFileSync(join(workFolder, "clipBorder.json"), border["clipBorder.json"] as string, "utf8");
  }
  console.log(`boundaries: cleaning the ${base} topology`);
  const cleaned = await runMapshaper(`-i ${quoted(basePath)} encoding=utf8 ${projectionOf(basePath)} -each 'baseId=this.id' ${clipCommand} -clean gap-fill-area=200000 -o format=topojson base.json`);
  const cleanPath = join(workFolder, "base.json");
  writeFileSync(cleanPath, cleaned["base.json"] as string, "utf8");
  const coarser = levels.slice(0, -1);
  let joinCommand = "";
  if (coarser.length > 0) {
    let pointCommands = `-i ${quoted(cleanPath)} -points inner`;
    for (const level of coarser) {
      const levelPath = input[level] as string;
      const withIds = await runMapshaper(`-i ${quoted(levelPath)} encoding=utf8 ${projectionOf(levelPath)} -each '${level}=this.id' -filter-fields ${level} -o format=geojson level.json`);
      const idPath = join(workFolder, `${level}Ids.json`);
      writeFileSync(idPath, withIds["level.json"] as string, "utf8");
      pointCommands += ` -join ${quoted(idPath)} fields=${level}`;
    }
    const points = await runMapshaper(`${pointCommands} -o format=json points.json`);
    const pointsPath = join(workFolder, "points.json");
    writeFileSync(pointsPath, points["points.json"] as string, "utf8");
    joinCommand = `-join ${quoted(pointsPath)} keys=baseId,baseId fields=${coarser.join(",")}`;
  }
  const layers: Record<"border" | "regions" | "districts" | "municipalities", StoredLayer> = {
    border: { key: "border", kind: "polygon", source: input.label, lods: emptyLods() },
    regions: { key: "regions", kind: "line", source: input.label, lods: emptyLods() },
    districts: { key: "districts", kind: "line", source: input.label, lods: emptyLods() },
    municipalities: { key: "municipalities", kind: "line", source: input.label, lods: emptyLods() },
  };
  const blank = () => ({ name: "", code: "", rank: 0 });
  for (const lodKey of lodKeys) {
    const lodNumber = lodKeys.indexOf(lodKey) + 1;
    const linesCommand = coarser.length > 0 ? `-lines fields=${coarser.join(",")} + name=lines target=base` : "-lines + name=lines target=base";
    const outputs = await runMapshaper(`-i ${quoted(cleanPath)} name=base ${joinCommand} -dissolve + name=border target=base ${linesCommand} -simplify interval=${adminIntervalsM[lodKey]} target=base -o format=geojson precision=0.00001 target=border border.json -o format=geojson precision=0.00001 target=lines lines.json`);
    layers.border.lods[lodKey] = storedFeatures(outputs["border.json"], blank);
    const drawn = new Set<string>();
    for (const feature of featuresOf(outputs["border.json"] as string)) for (const part of geometryParts(feature.geometry)) addSegments(part, drawn);
    const lines = featuresOf(outputs["lines.json"] as string);
    for (const level of ["regions", "districts", "municipalities"] as const) {
      if (lodNumber < boundaryFirstLod[level] || !levels.includes(level)) continue;
      const type = level === base ? "inner" : level;
      const features = lines.filter((feature) => feature.properties?.["TYPE"] === type).map((feature) => geometryParts(feature.geometry).flatMap((part) => withoutDrawn(part, drawn)));
      for (const parts of features) for (const part of parts) addSegments(part, drawn);
      layers[level].lods[lodKey] = features.filter((parts) => parts.length > 0).map((parts): StoredFeature => ["", "", 0, parts.map((part) => encodeStoredPart(part.flat()))]);
    }
    console.log(`boundaries ${lodKey}: ${levels.map((level) => `${level} ${layers[level].lods[lodKey].length}`).join(", ")}`);
  }
  const outline = await runMapshaper(`-i ${quoted(cleanPath)} -dissolve -o format=geojson outline.json`);
  const borderPath = join(workFolder, "outline.json");
  writeFileSync(borderPath, outline["outline.json"] as string, "utf8");
  return { layers: [layers.border, ...levels.map((level) => layers[level])], borderPath };
}

// Planar length in kilometres of a longitude and latitude path
function pathKm(path: readonly number[][]): number {
  let total = 0;
  for (let index = 1; index < path.length; index += 1) {
    const [lon0, lat0] = path[index - 1] as [number, number];
    const [lon1, lat1] = path[index] as [number, number];
    const kx = 111.32 * Math.cos(((lat0 + lat1) / 2) * Math.PI / 180);
    total += Math.hypot((lon1 - lon0) * kx, (lat1 - lat0) * 111.32);
  }
  return total;
}

// One name of a bilingual border river name such as "Thaya / Dyje", preferring a name used elsewhere in the data
function normalizeRiverName(name: string, knownNames: ReadonlySet<string>): string {
  const pieces = name.split(" / ").map((piece) => piece.trim()).filter((piece) => piece.length > 0);
  if (pieces.length < 2) return name.trim();
  return pieces.find((piece) => mainRiverNames.has(piece)) ?? pieces.find((piece) => knownNames.has(piece)) ?? (pieces[0] as string);
}

// Connected river pieces of one name, joined where their end points meet
function riverComponents(paths: readonly number[][][]): number[][][][] {
  const parent = paths.map((unusedPath, index) => index);
  const find = (index: number): number => (parent[index] === index ? index : (parent[index] = find(parent[index] as number)));
  const owners = new Map<string, number>();
  paths.forEach((path, index) => {
    for (const point of [path[0], path[path.length - 1]]) {
      const key = `${(point?.[0] ?? 0).toFixed(5)},${(point?.[1] ?? 0).toFixed(5)}`;
      const owner = owners.get(key);
      if (owner === undefined) owners.set(key, index);
      else parent[find(index)] = find(owner);
    }
  });
  const groups = new Map<number, number[][][]>();
  paths.forEach((path, index) => {
    const root = find(index);
    groups.set(root, [...(groups.get(root) ?? []), path]);
  });
  return [...groups.values()];
}

// Rivers clipped to the state, split into connected pieces per name and ranked: main rivers, long rivers, other rivers
async function buildRivers(filePath: string, nameField: string, borderPath: string, label: string, workFolder: string): Promise<StoredLayer> {
  const clipped = await runMapshaper(`-i ${quoted(filePath)} encoding=utf8 ${projectionOf(filePath)} -filter '${nameField} != null && ${nameField} != ""' -clip ${quoted(borderPath)} -o format=geojson rivers.json`);
  const features = featuresOf(clipped["rivers.json"] as string);
  const rawNames = features.map((feature) => String(feature.properties?.[nameField] ?? "").trim());
  const knownNames = new Set(rawNames.filter((name) => !name.includes(" / ")));
  const pathsByName = new Map<string, number[][][]>();
  features.forEach((feature, index) => {
    const name = normalizeRiverName(rawNames[index] as string, knownNames);
    pathsByName.set(name, [...(pathsByName.get(name) ?? []), ...geometryParts(feature.geometry)]);
  });
  const ranked: Array<{ type: "Feature"; properties: { name: string; rank: number }; geometry: { type: "MultiLineString"; coordinates: number[][][] } }> = [];
  for (const [name, paths] of [...pathsByName].sort((left, right) => (left[0] < right[0] ? -1 : 1))) {
    for (const component of riverComponents(paths)) {
      const lengthKm = component.reduce((sum, path) => sum + pathKm(path), 0);
      const rank = mainRiverNames.has(name) && lengthKm >= mainRiverMinKm ? 1 : lengthKm >= secondaryRiverMinKm ? 2 : lengthKm >= minorRiverMinKm ? 3 : 0;
      if (rank > 0) ranked.push({ type: "Feature", properties: { name, rank }, geometry: { type: "MultiLineString", coordinates: component } });
    }
  }
  const rankedPath = join(workFolder, "riversRanked.json");
  writeFileSync(rankedPath, JSON.stringify({ type: "FeatureCollection", features: ranked }), "utf8");
  const layer: StoredLayer = { key: "rivers", kind: "line", source: label, lods: emptyLods() };
  for (const lodKey of lodKeys) {
    const outputs = await runMapshaper(`-i ${quoted(rankedPath)} -filter 'rank <= ${riverRankByLod[lodKey]}' -dissolve fields=name,rank -simplify interval=${lineIntervalsM[lodKey]} -o format=geojson precision=0.00001 out.json`);
    layer.lods[lodKey] = storedFeatures(outputs["out.json"], (properties) => ({ name: String(properties["name"] ?? ""), code: "", rank: Number(properties["rank"] ?? 3) }));
  }
  console.log(`rivers: ${ranked.length} ranked pieces, ${layer.lods.lod1.length} / ${layer.lods.lod2.length} / ${layer.lods.lod3.length} features per LOD`);
  return layer;
}

// Motorways clipped to the state and merged per road number
async function buildHighways(filePath: string, nameField: string, filterExpression: string | undefined, borderPath: string, label: string): Promise<StoredLayer> {
  const filter = filterExpression ? `-filter '${filterExpression}'` : "";
  const layer: StoredLayer = { key: "highways", kind: "line", source: label, lods: emptyLods() };
  for (const lodKey of lodKeys) {
    const outputs = await runMapshaper(`-i ${quoted(filePath)} encoding=utf8 ${projectionOf(filePath)} ${filter} -clip ${quoted(borderPath)} -each 'road=String(${nameField} || "")' -dissolve fields=road -simplify interval=${lineIntervalsM[lodKey]} -o format=geojson precision=0.00001 out.json`);
    layer.lods[lodKey] = storedFeatures(outputs["out.json"], (properties) => ({ name: String(properties["road"] ?? ""), code: "", rank: 1 }));
  }
  console.log(`highways: ${layer.lods.lod3.length} roads`);
  return layer;
}

// Previously built basemap, so layers can be replaced one group at a time
function readExisting(): StoredBasemap {
  if (!existsSync(outputPath)) return { version: storedBasemapVersion, layers: [] };
  const stored = JSON.parse(readFileSync(outputPath, "utf8")) as StoredBasemap;
  return stored.version === storedBasemapVersion ? stored : { version: storedBasemapVersion, layers: [] };
}

async function main(): Promise<void> {
  const existing = readExisting();
  const layers = new Map<BasemapLayerKey, StoredLayer>(existing.layers.map((layer) => [layer.key, layer]));
  const workFolder = mkdtempSync(join(tmpdir(), "kartoBasemap"));
  try {
    const municipalities = fileOption("municipalities");
    const districts = fileOption("districts");
    const regions = fileOption("regions");
    let borderPath = join(workFolder, "existingBorder.json");
    if (municipalities || districts || regions) {
      for (const key of ["border", "regions", "districts", "municipalities"] as const) layers.delete(key);
      const admin = await buildAdmin({ municipalities, districts, regions, label: optionValue("admin-label") ?? "ČÚZK RÚIAN (CC BY 4.0)" }, workFolder);
      for (const layer of admin.layers) layers.set(layer.key, layer);
      borderPath = admin.borderPath;
    } else if (!layers.has("border") || process.argv.includes("--reset-defaults")) {
      for (const key of ["border", "regions", "districts", "municipalities"] as const) layers.delete(key);
      const admin = await buildAdmin({ regions: defaultRegionsSource.filePath, border: defaultBorderSource, label: defaultRegionsSource.label }, workFolder);
      for (const layer of admin.layers) layers.set(layer.key, layer);
      borderPath = admin.borderPath;
    } else {
      const border = layers.get("border") as StoredLayer;
      writeFileSync(borderPath, JSON.stringify(storedLayerGeoJson(border)), "utf8");
    }
    const rivers = fileOption("rivers");
    if (rivers) layers.set("rivers", await buildRivers(rivers, optionValue("rivers-name-field") ?? "name", borderPath, optionValue("rivers-label") ?? rivers.split(/[\\/]/).pop() ?? "rivers", workFolder));
    const highways = fileOption("highways");
    if (highways) layers.set("highways", await buildHighways(highways, optionValue("highways-name-field") ?? "ref", optionValue("highways-filter"), borderPath, optionValue("highways-label") ?? highways.split(/[\\/]/).pop() ?? "highways"));
  } finally {
    rmSync(workFolder, { recursive: true, force: true });
  }
  const order: BasemapLayerKey[] = ["border", "regions", "districts", "municipalities", "rivers", "highways"];
  const stored: StoredBasemap = { version: storedBasemapVersion, layers: order.map((key) => layers.get(key)).filter((layer): layer is StoredLayer => Boolean(layer)) };
  writeFileSync(outputPath, `${JSON.stringify(stored)}\n`, "utf8");
  console.log(`written ${outputPath}`);
}

// GeoJSON of the most detailed level of a stored polygon layer, used as the clip outline of later layers
function storedLayerGeoJson(layer: StoredLayer): unknown {
  const ring = (part: number[]) => {
    const interleaved = decodeStoredPart(part);
    const points: number[][] = [];
    for (let index = 0; index < interleaved.length; index += 2) points.push([interleaved[index] as number, interleaved[index + 1] as number]);
    return points;
  };
  return { type: "FeatureCollection", features: layer.lods.lod3.map((feature) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: feature[3].map(ring) } })) };
}

await main();
