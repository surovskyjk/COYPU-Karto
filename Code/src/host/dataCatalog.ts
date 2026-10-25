// Scans the data folder, caches normalized line sources by dataset change key and compiles networks per CRS
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, watch, writeFileSync } from "node:fs";
import type { FSWatcher } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { CompiledNetwork, FileReport, LineAttributes } from "../core/model/types.ts";
import { compareOrdinal } from "../core/text.ts";
import { compileNetwork, lineIdOf } from "./compiler.ts";
import type { StationOverrides } from "./compiler.ts";
import { codeRoot, loadVehicleAliases } from "./config.ts";
import type { NetworkSettings } from "./config.ts";
import { probeArchive, readCoypuArchive } from "./coypuReader.ts";
import { fileRegistryFileName, isoSeconds, readFileRegistry, reconcileRegistry, writeFileRegistry } from "./fileRegistry.ts";
import type { ObservedFile } from "./fileRegistry.ts";
import { kartoFolderName, lineAttributesFileName, readLineAttributes, updateLineAttributes } from "./lineAttributes.ts";
import { buildLineSource } from "./lineSource.ts";
import type { LineSource } from "./lineSource.ts";

const cacheVersion = 5;
const overridesFolderName = kartoFolderName;
const selfWriteWindowMs = 2000;

interface CachedEntry {
  cacheVersion: number;
  changeKey: string;
  source: LineSource | null;
  report: FileReport;
}

export interface ScanResult {
  sources: LineSource[];
  reports: FileReport[];
  overrides: StationOverrides;
  lineAttributes: Record<string, LineAttributes>;
  warnings: string[];
  signature: string;
}

// Report of a file before file metadata, registry dates and attributes are merged in
function emptyReport(fileName: string): FileReport {
  return {
    fileName, lineId: lineIdOf(fileName), status: "invalid", lineNumber: "", lineName: "", category: "", lengthKm: null, stopCounts: { os: 0, sp: 0, ex: 0 }, tiers: [], vehicleNames: [],
    message: "", scenarioCount: 0, okScenarioCount: 0, classicalRunCount: 0, classicalScenario: "", isPrecise: false, generatedAt: "", travelTimesStatus: "", travelTimesEvaluatedAt: "", coypuVersion: "", projectTitle: "", sourceCrs: "",
    fileSizeBytes: 0, modifiedAt: "", addedAt: "", contentChangedAt: "", electrified: false, narrowGauge: false,
  };
}

// Dataset part of a report derived from a normalized line source
function sourceReport(fileName: string, source: LineSource): FileReport {
  return {
    ...emptyReport(fileName),
    status: source.status,
    lineNumber: source.lineNumber,
    lineName: source.lineName,
    category: source.category,
    lengthKm: Math.round(source.lengthKm * 1000) / 1000,
    stopCounts: { os: source.stops.filter((stop) => stop.stopInOs).length, sp: source.stops.filter((stop) => stop.stopInSp).length, ex: source.stops.filter((stop) => stop.stopInEx).length },
    tiers: [...new Set(source.scenarios.filter((scenario) => scenario.source === "matrix").map((scenario) => scenario.tier))].sort(),
    vehicleNames: source.vehicleNames,
    message: source.warnings.join("; "),
    scenarioCount: source.scenarios.filter((scenario) => scenario.source === "matrix").length,
    okScenarioCount: source.scenarios.filter((scenario) => scenario.source === "matrix" && scenario.status === "ok").length,
    classicalRunCount: source.classical?.runCount ?? 0,
    classicalScenario: source.classical ? `${source.classical.tier}|${source.classical.pattern}|${source.classical.direction}` : "",
    isPrecise: source.isPrecise,
    generatedAt: source.generatedAt,
    travelTimesStatus: source.travelTimesStatus,
    travelTimesEvaluatedAt: source.travelTimesEvaluatedAt,
    coypuVersion: source.coypuVersion,
    projectTitle: source.projectTitle,
    sourceCrs: source.sourceCrs,
  };
}

// Every .coypu file below a folder as a sorted list of paths relative to it
export function listCoypuFiles(dataFolder: string): string[] {
  const found: string[] = [];
  const walk = (folderPath: string) => {
    if (!existsSync(folderPath)) return;
    for (const entryName of readdirSync(folderPath)) {
      const entryPath = join(folderPath, entryName);
      if (statSync(entryPath).isDirectory()) walk(entryPath);
      else if (entryName.toLowerCase().endsWith(".coypu")) found.push(relative(dataFolder, entryPath).replace(/\\/g, "/"));
    }
  };
  walk(dataFolder);
  return found.sort(compareOrdinal);
}

// Optional manual station aliases from Data/CZ/_karto/stationOverrides.json
function loadStationOverrides(dataFolder: string): StationOverrides {
  const overridesPath = join(dataFolder, overridesFolderName, "stationOverrides.json");
  if (!existsSync(overridesPath)) return { aliases: {} };
  const parsed = JSON.parse(readFileSync(overridesPath, "utf8")) as Partial<StationOverrides>;
  return { aliases: parsed.aliases ?? {} };
}

export class DataCatalog {
  readonly dataFolder: string;
  private readonly cacheFolder: string;
  private readonly memoryCache = new Map<string, CachedEntry>();
  private readonly networkCache = new Map<string, CompiledNetwork>();
  private lastScan: ScanResult | null = null;
  private watcher: FSWatcher | null = null;
  private selfWriteUntil = 0;

  constructor(dataFolder: string, cacheFolder = resolve(codeRoot, ".cache/lineSources")) {
    this.dataFolder = dataFolder;
    this.cacheFolder = cacheFolder;
  }

  // Cache file of one data file, named by a hash of its relative path
  private cachePath(fileName: string): string {
    return join(this.cacheFolder, `${createHash("sha1").update(fileName).digest("hex")}.json`);
  }

  // Cached entry of a file when its change key still matches
  private readCache(fileName: string, changeKey: string): CachedEntry | null {
    const inMemory = this.memoryCache.get(fileName);
    if (inMemory && inMemory.changeKey === changeKey) return inMemory;
    const cachePath = this.cachePath(fileName);
    if (!existsSync(cachePath)) return null;
    try {
      const stored = JSON.parse(readFileSync(cachePath, "utf8")) as CachedEntry;
      return stored.cacheVersion === cacheVersion && stored.changeKey === changeKey ? stored : null;
    } catch {
      return null;
    }
  }

  // Store an entry in memory and on disk
  private writeCache(fileName: string, entry: CachedEntry): void {
    this.memoryCache.set(fileName, entry);
    mkdirSync(this.cacheFolder, { recursive: true });
    writeFileSync(this.cachePath(fileName), JSON.stringify(entry), "utf8");
  }

  // Load or reuse the normalized source of one file
  private async loadFile(fileName: string, aliases: Record<string, string[]>): Promise<CachedEntry> {
    const filePath = join(this.dataFolder, fileName);
    let changeKey = "invalid";
    try {
      changeKey = (await probeArchive(filePath)).changeKey;
    } catch {
      changeKey = "invalid";
    }
    const cached = changeKey !== "invalid" && changeKey !== "none" ? this.readCache(fileName, changeKey) : null;
    if (cached) return cached;
    const result = await readCoypuArchive(filePath);
    let entry: CachedEntry;
    if (result.kind === "ok") {
      const source = buildLineSource(fileName, result.dataset, aliases, result.project, result.projectError);
      entry = { cacheVersion, changeKey: result.changeKey, source, report: sourceReport(fileName, source) };
    } else {
      entry = { cacheVersion, changeKey: result.changeKey, source: null, report: { ...emptyReport(fileName), status: result.kind, message: result.message } };
    }
    if (entry.changeKey !== "invalid" && entry.changeKey !== "none") this.writeCache(fileName, entry);
    return entry;
  }

  // Scan the data folder, reading only new or changed datasets, and merge file metadata, registry dates and attributes
  async scan(): Promise<ScanResult> {
    const aliases = loadVehicleAliases();
    const fileNames = listCoypuFiles(this.dataFolder);
    const sources: LineSource[] = [];
    const entries: Array<{ fileName: string; entry: CachedEntry; sizeBytes: number; modifiedMs: number }> = [];
    const observed: ObservedFile[] = [];
    for (const fileName of fileNames) {
      const entry = await this.loadFile(fileName, aliases);
      const stats = statSync(join(this.dataFolder, fileName));
      entries.push({ fileName, entry, sizeBytes: stats.size, modifiedMs: stats.mtimeMs });
      observed.push({ fileName, changeKey: entry.changeKey, birthtimeMs: stats.birthtimeMs });
      if (entry.source) sources.push(entry.source);
    }
    const registry = reconcileRegistry(readFileRegistry(this.dataFolder), observed, Date.now());
    if (fileNames.length > 0 || existsSync(join(this.dataFolder, overridesFolderName, fileRegistryFileName))) writeFileRegistry(this.dataFolder, registry);
    const attributesResult = readLineAttributes(this.dataFolder);
    const lineAttributes = attributesResult.attributes;
    const reports = entries.map(({ fileName, entry, sizeBytes, modifiedMs }): FileReport => {
      const registered = registry[fileName];
      const attributes = lineAttributes[lineIdOf(fileName)];
      return {
        ...entry.report,
        fileSizeBytes: sizeBytes,
        modifiedAt: isoSeconds(modifiedMs),
        addedAt: registered?.firstSeenAt ?? "",
        contentChangedAt: registered?.contentChangedAt ?? "",
        electrified: entry.source ? attributes?.electrified ?? false : false,
        narrowGauge: entry.source ? attributes?.narrowGauge ?? false : false,
      };
    });
    const overrides = loadStationOverrides(this.dataFolder);
    const warnings = attributesResult.error ? [attributesResult.error] : [];
    const keys = reports.map((report) => `${report.fileName}=${entries.find((item) => item.fileName === report.fileName)?.entry.changeKey}|${report.modifiedAt}|${report.fileSizeBytes}|${report.addedAt}|${report.contentChangedAt}`);
    const signature = createHash("sha256").update(JSON.stringify({ keys, overrides, aliases, lineAttributes, warnings })).digest("hex");
    this.lastScan = { sources, reports, overrides, lineAttributes, warnings, signature };
    return this.lastScan;
  }

  // Change the attributes of one loaded line, write them and rescan
  async setLineAttributes(lineId: string, changes: Partial<LineAttributes>): Promise<ScanResult> {
    const scan = this.lastScan ?? (await this.scan());
    if (!scan.sources.some((source) => lineIdOf(source.fileName) === lineId)) throw new Error(`unknown line ${lineId}`);
    const clean: Partial<LineAttributes> = {};
    if (typeof changes.electrified === "boolean") clean.electrified = changes.electrified;
    if (typeof changes.narrowGauge === "boolean") clean.narrowGauge = changes.narrowGauge;
    this.selfWriteUntil = Date.now() + selfWriteWindowMs;
    updateLineAttributes(this.dataFolder, lineId, clean);
    return this.scan();
  }

  // Compiled network of the last scan in one CRS, memoized by scan signature and settings
  async network(crsCode: string, settings: NetworkSettings): Promise<CompiledNetwork> {
    const scan = this.lastScan ?? (await this.scan());
    const memoKey = `${scan.signature}|${crsCode}|${JSON.stringify(settings)}`;
    const memoized = this.networkCache.get(memoKey);
    if (memoized) return memoized;
    const network = compileNetwork({ sources: scan.sources, reports: scan.reports, crsCode, settings, overrides: scan.overrides, lineAttributes: scan.lineAttributes });
    network.warnings.push(...scan.warnings);
    this.networkCache.clear();
    this.networkCache.set(memoKey, network);
    return network;
  }

  // Watch the data folder and call back after changes settle
  watch(onChange: () => void, debounceMs = 600): void {
    if (this.watcher || !existsSync(this.dataFolder)) return;
    let timer: NodeJS.Timeout | null = null;
    this.watcher = watch(this.dataFolder, { recursive: true }, (unusedEvent, changedName) => {
      const name = String(changedName ?? "").replace(/\\/g, "/");
      if (name.endsWith(fileRegistryFileName) || name.endsWith(".tmp") || name.includes("/.") || name.startsWith(".")) return;
      if (name.endsWith(lineAttributesFileName) && Date.now() < this.selfWriteUntil) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onChange();
      }, debounceMs);
    });
  }

  // Stop watching the data folder
  close(): void {
    this.watcher?.close();
    this.watcher = null;
  }
}
