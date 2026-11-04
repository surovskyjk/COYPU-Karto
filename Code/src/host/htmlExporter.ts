// Deterministic export of a self-contained HTML map: Elementor snippet, standalone page and the preset that regenerates them
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { deflateSync, strToU8 } from "fflate";
import { encodeBasemap, encodeNetwork } from "../core/codec/networkCodec.ts";
import type { BasemapLayerKey, Bbox, CompiledNetwork, PatternKey, ProjectedBasemap, TierKey, TravelScenario, VehicleKey } from "../core/model/types.ts";
import { basemapLayerKeys } from "../core/model/types.ts";
import type { DisplayState } from "../core/render/scene.ts";
import type { LodThresholds } from "../core/render/view.ts";
import { resolveLines, vehicleMatches } from "../core/scenarioResolver.ts";
import type { ScenarioState } from "../core/scenarioResolver.ts";
import { fontFiles } from "../viewer/fontFaceCss.ts";
import { projectedBasemap } from "./basemapService.ts";
import { codeRoot, loadConfig, resolveConfiguredPath } from "./config.ts";
import type { DataCatalog } from "./dataCatalog.ts";
import { kartoVersion } from "./version.ts";

export interface HtmlPreset {
  name: string;
  crsCode: string;
  language: string;
  scenario: ScenarioState;
  display: DisplayState;
  heightCss: string;
  controls: "full" | "fixed";
  includeDetail: boolean;
  includeMunicipalities: boolean;
  includedTiers: TierKey[];
  includedVehicles: VehicleKey[] | null;
  includedPatterns: PatternKey[];
  initialExtent: Bbox | null;
  title: string;
}

export interface HtmlSizeReport {
  runtimeBytes: number;
  networkBytes: number;
  basemapBytes: number;
  fontBytes: number;
  totalBytes: number;
  budgetBytes: number;
  isOverBudget: boolean;
  lineCount: number;
  scenarioCount: number;
}

export interface HtmlExportResult {
  report: HtmlSizeReport;
  snippet: string;
  files: Array<{ fileName: string; filePath: string; downloadUrl: string }>;
  contentHash: string;
}

export interface EmbedPayload {
  version: number;
  kartoVersion: string;
  language: string;
  controls: "full" | "fixed";
  scenario: ScenarioState;
  display: DisplayState;
  lodThresholds: LodThresholds;
  initialExtent: Bbox | null;
  title: string;
  network: ReturnType<typeof encodeNetwork>;
  basemap: ReturnType<typeof encodeBasemap>;
}

const runtimePath = resolve(codeRoot, "dist/embed/kartoEmbed.js");
const fontFolder = resolve(codeRoot, "assets/fonts");

// Fill a partial preset with defaults from the configuration so every field is explicit and stable
export function normalizePreset(rawPreset: Partial<HtmlPreset>): HtmlPreset {
  const config = loadConfig();
  const scenario = { lineOverrides: {}, hiddenLineIds: [], ...config.scenario, ...(rawPreset.scenario ?? {}) } as ScenarioState;
  const merged = { colorMode: config.display.colorMode, layers: config.display.layers, locale: rawPreset.language === "en" ? "en-GB" : "cs-CZ", uncategorizedAs: config.network.uncategorizedAs, viewMode: config.display.viewMode, showTimesInNetwork: config.display.showTimesInNetwork, ...(rawPreset.display ?? {}) };
  const display = { ...merged, viewMode: merged.viewMode === "network" ? "network" : "travelTimes", showTimesInNetwork: merged.showTimesInNetwork === true } as DisplayState;
  return {
    name: (rawPreset.name ?? "coypuKarto").replace(/[^A-Za-z0-9_-]+/g, "") || "coypuKarto",
    crsCode: rawPreset.crsCode ?? config.crsCode,
    language: rawPreset.language === "en" ? "en" : "cs",
    scenario,
    display,
    heightCss: /^[0-9.]+(px|vh|rem|em|%)$/.test(rawPreset.heightCss ?? "") ? (rawPreset.heightCss as string) : "80vh",
    controls: rawPreset.controls === "fixed" ? "fixed" : "full",
    includeDetail: rawPreset.includeDetail ?? true,
    includeMunicipalities: rawPreset.includeMunicipalities ?? false,
    includedTiers: [...new Set(rawPreset.includedTiers ?? [])].sort() as TierKey[],
    includedVehicles: rawPreset.includedVehicles ? ([...new Set(rawPreset.includedVehicles)].sort() as VehicleKey[]) : null,
    includedPatterns: [...new Set(rawPreset.includedPatterns ?? ["Os", "Sp", "Ex"])].sort() as PatternKey[],
    initialExtent: rawPreset.initialExtent ?? null,
    title: rawPreset.title ?? "",
  };
}

// Keep only visible lines and the scenarios the exported map can show, so the payload stays small
export function filterNetworkForPreset(network: CompiledNetwork, preset: HtmlPreset): CompiledNetwork {
  const hidden = new Set(preset.scenario.hiddenLineIds);
  const uncategorizedAs = preset.display.uncategorizedAs;
  const dropsTimes = preset.controls === "fixed" && preset.display.viewMode === "network" && !preset.display.showTimesInNetwork;
  const fixedScenarios = new Set(resolveLines(network.lines, preset.scenario, uncategorizedAs).flatMap((entry) => Object.values(entry.scenarios)));
  const tiers = preset.includedTiers.length > 0 ? preset.includedTiers : [...new Set([preset.scenario.uniform, preset.scenario.national, preset.scenario.regional, ...Object.values(preset.scenario.categories ?? {})].map((assignment) => assignment.tier))];
  const isIncludedVehicle = (scenario: TravelScenario) => !preset.includedVehicles || preset.includedVehicles.some((vehicle) => vehicleMatches(scenario, vehicle));
  const lines = network.lines
    .filter((line) => !hidden.has(line.lineId))
    .map((line) => {
      const scenarios = dropsTimes ? [] : line.scenarios.filter((scenario) => {
        if (scenario.status !== "ok") return false;
        if (preset.controls === "fixed") return fixedScenarios.has(scenario);
        if (!isIncludedVehicle(scenario)) return false;
        return scenario.source === "classical" || (tiers.includes(scenario.tier) && preset.includedPatterns.includes(scenario.pattern));
      });
      return { ...line, scenarios, tiers: [...new Set(scenarios.filter((scenario) => scenario.source === "matrix").map((scenario) => scenario.tier))].sort() as TierKey[] };
    });
  const lineIds = new Set(lines.map((line) => line.lineId));
  const stations = network.stations.filter((station) => station.lineIds.some((lineId) => lineIds.has(lineId))).map((station) => ({ ...station, lineIds: station.lineIds.filter((lineId) => lineIds.has(lineId)) }));
  return { ...network, lines, stations, files: [], warnings: [] };
}

// Deflate and base64 encode a JSON value deterministically
function packJson(value: unknown): string {
  return Buffer.from(deflateSync(strToU8(JSON.stringify(value)), { level: 9, mem: 8 })).toString("base64");
}

// Built embed runtime source
function readRuntime(): string {
  if (!existsSync(runtimePath)) throw new Error("The embed runtime is not built yet, run: npm run build");
  return readFileSync(runtimePath, "utf8");
}

// Fallback font files as data URLs keyed by file name
function fontDataUrls(): Record<string, string> {
  const urls: Record<string, string> = {};
  for (const file of fontFiles) urls[file.fileName] = `data:font/woff2;base64,${readFileSync(join(fontFolder, file.fileName)).toString("base64")}`;
  return urls;
}

// Build the snippet, the standalone page and the size report from a network, basemap and preset
export function buildHtmlExport(network: CompiledNetwork, basemap: ProjectedBasemap, preset: HtmlPreset, lodThresholds: LodThresholds, budgetKb: number, runtimeSource: string = readRuntime()): { snippet: string; standalone: string; report: HtmlSizeReport; contentHash: string } {
  const filtered = filterNetworkForPreset(network, preset);
  const layerKeys = basemapLayerKeys.filter((key) => (key === "municipalities" ? preset.includeMunicipalities : true)) as BasemapLayerKey[];
  const encodedNetwork = encodeNetwork(filtered, preset.includeDetail);
  const encodedBasemap = encodeBasemap(basemap, layerKeys, preset.includeDetail);
  const payload: EmbedPayload = { version: 1, kartoVersion, language: preset.language, controls: preset.controls, scenario: preset.scenario, display: { ...preset.display, layers: { ...preset.display.layers, municipalities: preset.includeMunicipalities && preset.display.layers.municipalities } }, lodThresholds, initialExtent: preset.initialExtent, title: preset.title, network: encodedNetwork, basemap: encodedBasemap };
  const packedNetwork = packJson({ ...payload, basemap: null });
  const packedBasemap = packJson(encodedBasemap);
  const fonts = fontDataUrls();
  const runtime = runtimeSource.replace(/<\/(script)/gi, "<\\/$1").trim();
  const contentHash = createHash("sha256").update(packedNetwork).update(packedBasemap).update(runtime).update(JSON.stringify(preset)).digest("hex");
  const instanceId = `coypuKarto-${contentHash.slice(0, 12)}`;
  const dataJson = JSON.stringify({ payload: packedNetwork, basemap: packedBasemap, fonts }).replace(/</g, "\\u003c");
  const noScript = preset.language === "en" ? "This interactive map needs JavaScript." : "Interaktivní mapa vyžaduje JavaScript.";
  const snippet = [
    `<div class="coypuKarto" id="${instanceId}" data-karto-version="${kartoVersion}" data-karto-data="${contentHash.slice(0, 16)}" style="position:relative;display:block;width:100%;height:${preset.heightCss};min-height:420px;background:#FBFAF6"><noscript>${noScript}</noscript></div>`,
    `<script type="application/json" id="${instanceId}-data">${dataJson}</script>`,
    `<script>${runtime}\n;coypuKartoEmbed.mount(${JSON.stringify(instanceId)});</script>`,
  ].join("\n");
  const title = preset.title || (preset.language === "en" ? "COYPU Karto – railway travel times" : "COYPU Karto – jízdní doby na železnici");
  const standalone = [
    "<!doctype html>",
    `<html lang="${preset.language}">`,
    "<head>",
    "<meta charset=\"utf-8\">",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
    `<title>${title.replace(/</g, "&lt;")}</title>`,
    "<style>html,body{margin:0;padding:0;height:100%;background:#FBFAF6}</style>",
    "</head>",
    "<body>",
    snippet.replace(`height:${preset.heightCss};`, "height:100vh;"),
    "</body>",
    "</html>",
    "",
  ].join("\n");
  const fontBytes = Object.values(fonts).reduce((sum, url) => sum + url.length, 0);
  const totalBytes = Buffer.byteLength(snippet, "utf8");
  const report: HtmlSizeReport = {
    runtimeBytes: Buffer.byteLength(runtime, "utf8"),
    networkBytes: packedNetwork.length,
    basemapBytes: packedBasemap.length,
    fontBytes,
    totalBytes,
    budgetBytes: budgetKb * 1024,
    isOverBudget: totalBytes > budgetKb * 1024,
    lineCount: filtered.lines.length,
    scenarioCount: filtered.lines.reduce((sum, line) => sum + line.scenarios.length, 0),
  };
  return { snippet, standalone, report, contentHash };
}

// Studio and CLI entry: compile, build and optionally write the export files and preset
export async function exportHtmlPreset(catalog: DataCatalog, rawPreset: unknown, isReportOnly: boolean, outFolder?: string): Promise<HtmlExportResult> {
  const config = loadConfig();
  const preset = normalizePreset((rawPreset ?? {}) as Partial<HtmlPreset>);
  const network = await catalog.network(preset.crsCode, config.network);
  const built = buildHtmlExport(network, projectedBasemap(preset.crsCode), preset, config.lod, config.export.htmlBudgetKb);
  if (isReportOnly) return { report: built.report, snippet: "", files: [], contentHash: built.contentHash };
  const folder = outFolder ?? resolveConfiguredPath(config.exportFolder);
  mkdirSync(folder, { recursive: true });
  const outputs: Array<[string, string]> = [[`${preset.name}.elementor.html`, built.snippet], [`${preset.name}.standalone.html`, built.standalone], [`${preset.name}.preset.json`, `${JSON.stringify(preset, null, 2)}\n`]];
  const files = outputs.map(([fileName, content]) => {
    const filePath = join(folder, fileName);
    writeFileSync(filePath, content, "utf8");
    return { fileName, filePath, downloadUrl: `/exports/${encodeURIComponent(fileName)}` };
  });
  return { report: built.report, snippet: built.snippet, files, contentHash: built.contentHash };
}
