// Scans the data folder, caches normalized line sources by dataset change key and compiles networks per CRS
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, watch, writeFileSync } from "node:fs";
import type { FSWatcher } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { CompiledNetwork, FileReport } from "../core/model/types.ts";
import { compareOrdinal } from "../core/text.ts";
import { compileNetwork } from "./compiler.ts";
import type { StationOverrides } from "./compiler.ts";
import { codeRoot, loadVehicleAliases } from "./config.ts";
import type { NetworkSettings } from "./config.ts";
import { probeArchive, readCoypuArchive } from "./coypuReader.ts";
import { buildLineSource } from "./lineSource.ts";
import type { LineSource } from "./lineSource.ts";

const cacheVersion = 1;
const overridesFolderName = "_karto";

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
  signature: string;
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
    const emptyReport: FileReport = { fileName, status: "invalid", lineNumber: "", lineName: "", message: "", scenarioCount: 0, okScenarioCount: 0, generatedAt: "" };
    let entry: CachedEntry;
    if (result.kind === "ok") {
      const source = buildLineSource(fileName, result.dataset, aliases);
      const okCount = source.scenarios.filter((scenario) => scenario.status === "ok").length;
      entry = {
        cacheVersion,
        changeKey: result.changeKey,
        source,
        report: { ...emptyReport, status: source.status, lineNumber: source.lineNumber, lineName: source.lineName, message: source.warnings.join("; "), scenarioCount: source.scenarios.length, okScenarioCount: okCount, generatedAt: source.generatedAt },
      };
    } else {
      entry = { cacheVersion, changeKey: result.changeKey, source: null, report: { ...emptyReport, status: result.kind, message: result.message } };
    }
    if (entry.changeKey !== "invalid" && entry.changeKey !== "none") this.writeCache(fileName, entry);
    return entry;
  }

  // Scan the data folder, reading only new or changed datasets
  async scan(): Promise<ScanResult> {
    const aliases = loadVehicleAliases();
    const fileNames = listCoypuFiles(this.dataFolder);
    const sources: LineSource[] = [];
    const reports: FileReport[] = [];
    const keys: string[] = [];
    for (const fileName of fileNames) {
      const entry = await this.loadFile(fileName, aliases);
      reports.push(entry.report);
      keys.push(`${fileName}=${entry.changeKey}`);
      if (entry.source) sources.push(entry.source);
    }
    const overrides = loadStationOverrides(this.dataFolder);
    const signature = createHash("sha256").update(JSON.stringify({ keys, overrides, aliases })).digest("hex");
    this.lastScan = { sources, reports, overrides, signature };
    return this.lastScan;
  }

  // Compiled network of the last scan in one CRS, memoized by scan signature and settings
  async network(crsCode: string, settings: NetworkSettings): Promise<CompiledNetwork> {
    const scan = this.lastScan ?? (await this.scan());
    const memoKey = `${scan.signature}|${crsCode}|${JSON.stringify(settings)}`;
    const memoized = this.networkCache.get(memoKey);
    if (memoized) return memoized;
    const network = compileNetwork({ sources: scan.sources, reports: scan.reports, crsCode, settings, overrides: scan.overrides });
    this.networkCache.clear();
    this.networkCache.set(memoKey, network);
    return network;
  }

  // Watch the data folder and call back after changes settle
  watch(onChange: () => void, debounceMs = 600): void {
    if (this.watcher || !existsSync(this.dataFolder)) return;
    let timer: NodeJS.Timeout | null = null;
    this.watcher = watch(this.dataFolder, { recursive: true }, () => {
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
