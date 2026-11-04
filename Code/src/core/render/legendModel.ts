// Automatic legend content derived only from what the current scene actually draws
import type { Translator } from "../i18n/i18n.ts";
import type { MessageKey } from "../i18n/i18n.ts";
import type { CompiledNetwork, LineCategory, PatternKey, TierKey, VehicleClass, VehicleKey } from "../model/types.ts";
import { vehicleClasses, vehicleNamePrefix } from "../model/types.ts";
import { categoryColorOf, categoryLabel, compareCategories, isMainCategory } from "../lineCategories.ts";
import { categoryAssignment } from "../scenarioResolver.ts";
import type { ScenarioAssignment, ScenarioState } from "../scenarioResolver.ts";
import { compareNatural } from "../text.ts";
import type { DisplayState, Scene } from "./scene.ts";
import { basemapStroke, basemapStyleOf, electrificationColors, markerStrokeColor, networkPalette, networkTrackWidth, palette, speedClasses, trackWidth, vehicleColorOf } from "./styles.ts";
import type { BasemapLineKey, ColorMode, MarkerKind } from "./styles.ts";

export interface LegendItem {
  kind: "track" | "marker" | "time" | "lineNumber" | "note";
  label: string;
  color: string;
  width: number;
  isDashed: boolean;
  decoration: "ticks" | null;
  markerKind: MarkerKind | null;
  trackColor: string;
  sampleText: string;
  dash: readonly number[] | null;
}

export interface LegendSection {
  title: string;
  items: LegendItem[];
}

// Translated short names of a scenario assignment
export function assignmentNames(assignment: ScenarioAssignment, translator: Translator): { vehicle: string; pattern: string; tier: string } {
  return {
    vehicle: vehicleName(assignment.vehicleClass, translator),
    pattern: translator.t(`pattern${assignment.pattern}` as MessageKey),
    tier: translator.t(`tier${assignment.tier}` as MessageKey),
  };
}

// Translated pattern short code
export function patternShort(pattern: PatternKey, translator: Translator): string {
  return translator.t(`patternShort${pattern}` as MessageKey);
}

// Translated tier name
export function tierName(tier: TierKey, translator: Translator): string {
  return translator.t(`tier${tier}` as MessageKey);
}

// Translated name of a baseline vehicle class, or the stored name of a vehicle chosen by name
export function vehicleName(vehicle: VehicleKey, translator: Translator): string {
  if (vehicle.startsWith(vehicleNamePrefix)) return vehicle.slice(vehicleNamePrefix.length);
  return vehicleClasses.includes(vehicle as VehicleClass) ? translator.t(`vehicle${vehicle}` as MessageKey) : vehicle;
}

// Item constructor with neutral defaults
function item(partial: Partial<LegendItem> & Pick<LegendItem, "kind" | "label">): LegendItem {
  return { color: palette.ink, width: 2, isDashed: false, decoration: null, markerKind: null, trackColor: palette.trackBlue, sampleText: "", dash: null, ...partial };
}

// Track symbology section for the colour mode, listing only classes present in the scene
function trackSection(scene: Scene, colorMode: ColorMode, translator: Translator): LegendSection {
  const items: LegendItem[] = [];
  const width = (category: LineCategory) => trackWidth(category, scene.lod, colorMode);
  if (colorMode === "classic") items.push(item({ kind: "track", label: translator.t("legendTrackClassic"), color: palette.trackBlue, width: width("regional") }));
  if (colorMode === "category") {
    for (const category of [...scene.usedCategories].sort(compareCategories)) {
      const storedColor = scene.resolved.find((entry) => entry.line.category === category && entry.line.categoryColor)?.line.categoryColor ?? null;
      items.push(item({ kind: "track", label: categoryLabel(category, translator, true), color: categoryColorOf(category, storedColor), width: width(category) }));
    }
  }
  if (colorMode === "vehicle") {
    for (const vehicle of scene.usedVehicleClasses) items.push(item({ kind: "track", label: vehicleName(vehicle, translator), color: vehicleColorOf(vehicle), width: width("regional") }));
  }
  if (colorMode === "electrification") {
    const present = new Set(scene.resolved.map((entry) => entry.line.electrified));
    if (present.has(true)) items.push(item({ kind: "track", label: translator.t("legendElectrified"), color: electrificationColors.electrified, width: width("regional") }));
    if (present.has(false)) items.push(item({ kind: "track", label: translator.t("legendNonElectrified"), color: electrificationColors.nonElectrified, width: width("regional") }));
  }
  if (colorMode === "efficiency") {
    let lower = 0;
    for (const speedClass of speedClasses) {
      const label = Number.isFinite(speedClass.upToKmh) ? (lower === 0 ? `< ${speedClass.upToKmh}` : `${lower}–${speedClass.upToKmh}`) : `≥ ${lower}`;
      items.push(item({ kind: "track", label: `${label} ${translator.t("unitKmh")}`, color: speedClass.color, width: width("regional") }));
      lower = speedClass.upToKmh;
    }
  }
  if (scene.hasNoDataLines) items.push(item({ kind: "track", label: translator.t("legendNoData"), color: palette.noData, width: width("regional"), isDashed: true }));
  const title = colorMode === "efficiency" ? translator.t("legendSpeed") : translator.t("fieldColorMode");
  return { title, items };
}

// Network view track section: main and secondary lines, electrification ticks, narrow gauge and line numbers present in the scene
function networkTrackSection(scene: Scene, translator: Translator): LegendSection {
  const items: LegendItem[] = [];
  const bases = scene.tracks.filter((track) => track.segment === null && !track.isHidden);
  const secondaryWidth = networkTrackWidth(false, scene.lod);
  const base = { kind: "track" as const, color: networkPalette.track };
  if (bases.some((track) => isMainCategory(track.category))) items.push(item({ ...base, label: translator.t("legendMainLine"), width: networkTrackWidth(true, scene.lod) }));
  if (bases.some((track) => !isMainCategory(track.category))) items.push(item({ ...base, label: translator.t("legendSecondaryLine"), width: secondaryWidth }));
  if (bases.some((track) => track.decoration === "ticks")) items.push(item({ ...base, label: translator.t("legendElectrified"), width: secondaryWidth, decoration: "ticks" }));
  if (bases.some((track) => track.isDashed)) items.push(item({ ...base, label: translator.t("legendNarrowGauge"), width: secondaryWidth * 0.75, isDashed: true }));
  const numbers = scene.lineNumberLabels.map((label) => label.text).sort(compareNatural);
  if (numbers.length > 0) items.push(item({ kind: "lineNumber", label: translator.t("legendLineNumber"), color: networkPalette.lineNumber, sampleText: numbers[0] as string }));
  return { title: translator.t("legendNetwork"), items };
}

// Station hierarchy section with the marker kinds present in the scene
function stationSection(scene: Scene, translator: Translator): LegendSection {
  const present = new Set(scene.stations.map((symbol) => symbol.kind));
  const order: Array<[MarkerKind, MessageKey]> = [["hub3", "legendHub3"], ["hub2", "legendHub2"], ["sp", "legendSp"], ["os", "legendOs"], ["pass", "legendPass"]];
  const trackColor = scene.viewMode === "network" ? networkPalette.track : palette.trackBlue;
  const labelOf = (kind: MarkerKind, key: MessageKey) => (scene.viewMode === "network" && kind === "sp" ? translator.t("legendStation") : translator.t(key));
  return { title: translator.t("hoverStopClass"), items: order.filter(([kind]) => present.has(kind)).map(([kind, key]) => item({ kind: "marker", label: labelOf(kind, key), markerKind: kind, color: markerStrokeColor(kind, scene.viewMode), trackColor })) };
}

const basemapLegendOrder: ReadonlyArray<[BasemapLineKey, MessageKey]> = [["rivers", "layerRivers"], ["highways", "layerHighways"], ["border", "layerBorder"], ["regions", "layerRegions"], ["districts", "layerDistricts"], ["municipalities", "layerMunicipalities"]];

// Basemap layers drawn in the scene at its level of detail
function basemapSection(scene: Scene, translator: Translator): LegendSection {
  const style = basemapStyleOf(scene.viewMode);
  const present = new Set(scene.basemapLayers.map((entry) => entry.layer.key));
  const items = basemapLegendOrder.filter(([key]) => present.has(key)).map(([key, label]) => {
    const stroke = basemapStroke(style, key, scene.lod);
    return item({ kind: "track", label: translator.t(label), color: stroke.color, width: Math.max(stroke.width, 0.6), dash: stroke.dash.length > 0 ? stroke.dash : null });
  });
  return { title: translator.t("legendBasemap"), items };
}

// Travel time and scenario rule notes
function ruleSection(network: CompiledNetwork, scene: Scene, state: ScenarioState, translator: Translator): LegendSection {
  const items: LegendItem[] = [];
  const sample = scene.metric === "raw" ? "03:37" : "12:30";
  items.push(item({ kind: "time", label: translator.t(scene.metric === "raw" ? "legendTimeRaw" : "legendTimeScheduled"), sampleText: sample }));
  const isClassical = state.source === "classical";
  const uniformKey: MessageKey = isClassical ? "legendScenarioUniformClassical" : "legendScenarioUniform";
  if (state.mode === "uniform") {
    items.push(item({ kind: "note", label: translator.t(uniformKey, assignmentNames(state.uniform, translator)) }));
  } else {
    for (const category of [...new Set(scene.resolved.map((entry) => entry.effectiveCategory))].sort(compareCategories)) {
      items.push(item({ kind: "note", label: translator.t(isClassical ? "legendScenarioCategoryClassical" : "legendScenarioCategory", { category: categoryLabel(category, translator), ...assignmentNames(categoryAssignment(state, category), translator) }) }));
    }
  }
  items.push(item({ kind: "note", label: translator.t(isClassical ? "legendSourceClassical" : "legendSourceMatrix") }));
  const directionKey: MessageKey = isClassical ? "directionFromRun" : state.direction === "forward" ? "directionForward" : state.direction === "reverse" ? "directionReverse" : "directionBoth";
  items.push(item({ kind: "note", label: translator.t("legendDirection", { direction: translator.t(directionKey) }) }));
  if (scene.metric === "scheduled") {
    const settings = [...new Set(network.lines.filter((line) => line.scheduleSettings).map((line) => JSON.stringify(line.scheduleSettings)))];
    const first = network.lines.find((line) => line.scheduleSettings)?.scheduleSettings;
    const margins = first ? [...new Set(Object.values(first.recoveryMargins).map((margin) => margin.percent))] : [];
    if (settings.length === 1 && first && margins.length === 1) {
      items.push(item({ kind: "note", label: translator.t("legendScheduleRule", { percent: translator.formatDecimal(margins[0] as number, 0), step: translator.formatDecimal(first.roundingStepMin, 1) }) }));
    } else if (settings.length > 0) {
      items.push(item({ kind: "note", label: translator.t("legendScheduleMixed") }));
    }
  } else {
    items.push(item({ kind: "note", label: translator.t("legendRawRule") }));
  }
  return { title: translator.t("fieldMetric"), items };
}

// Complete legend of the current scene, the network view lists travel time rules only while times are shown
export function buildLegend(network: CompiledNetwork, scene: Scene, state: ScenarioState, display: DisplayState, translator: Translator): LegendSection[] {
  if (scene.viewMode === "network") {
    const sections = [networkTrackSection(scene, translator), stationSection(scene, translator)];
    if (display.showTimesInNetwork) sections.push(ruleSection(network, scene, state, translator));
    return [...sections, basemapSection(scene, translator)].filter((section) => section.items.length > 0);
  }
  return [trackSection(scene, display.colorMode, translator), stationSection(scene, translator), ruleSection(network, scene, state, translator), basemapSection(scene, translator)].filter((section) => section.items.length > 0);
}
