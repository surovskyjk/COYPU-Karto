// Automatic legend content derived only from what the current scene actually draws
import type { Translator } from "../i18n/i18n.ts";
import type { MessageKey } from "../i18n/i18n.ts";
import type { CompiledNetwork, LineCategory, PatternKey, TierKey, VehicleClass } from "../model/types.ts";
import type { ScenarioAssignment, ScenarioState } from "../scenarioResolver.ts";
import type { Scene } from "./scene.ts";
import { categoryColors, palette, speedClasses, trackWidth, vehicleColors } from "./styles.ts";
import type { ColorMode, MarkerKind } from "./styles.ts";

export interface LegendItem {
  kind: "track" | "marker" | "time" | "note";
  label: string;
  color: string;
  width: number;
  isDashed: boolean;
  markerKind: MarkerKind | null;
  sampleText: string;
}

export interface LegendSection {
  title: string;
  items: LegendItem[];
}

// Translated short names of a scenario assignment
export function assignmentNames(assignment: ScenarioAssignment, translator: Translator): { vehicle: string; pattern: string; tier: string } {
  return {
    vehicle: translator.t(`vehicle${assignment.vehicleClass}` as MessageKey),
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

// Translated vehicle class name
export function vehicleName(vehicleClass: VehicleClass, translator: Translator): string {
  return translator.t(`vehicle${vehicleClass}` as MessageKey);
}

// Item constructor with neutral defaults
function item(partial: Partial<LegendItem> & Pick<LegendItem, "kind" | "label">): LegendItem {
  return { color: palette.ink, width: 2, isDashed: false, markerKind: null, sampleText: "", ...partial };
}

// Track symbology section for the colour mode, listing only classes present in the scene
function trackSection(scene: Scene, colorMode: ColorMode, translator: Translator): LegendSection {
  const items: LegendItem[] = [];
  const width = (category: LineCategory) => trackWidth(category, scene.lod, colorMode);
  if (colorMode === "classic") items.push(item({ kind: "track", label: translator.t("legendTrackClassic"), color: palette.trackBlue, width: width("regional") }));
  if (colorMode === "category") {
    for (const category of ["national", "regional", "unspecified"] as const) {
      if (!scene.usedCategories.includes(category)) continue;
      const key: MessageKey = category === "national" ? "categoryNationalLines" : category === "regional" ? "categoryRegionalLines" : "categoryUnspecified";
      items.push(item({ kind: "track", label: translator.t(key), color: categoryColors[category], width: width(category) }));
    }
  }
  if (colorMode === "vehicle") {
    for (const vehicleClass of scene.usedVehicleClasses as VehicleClass[]) items.push(item({ kind: "track", label: vehicleName(vehicleClass, translator), color: vehicleColors[vehicleClass], width: width("regional") }));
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

// Station hierarchy section with the marker kinds present in the scene
function stationSection(scene: Scene, translator: Translator): LegendSection {
  const present = new Set(scene.stations.map((symbol) => symbol.kind));
  const order: Array<[MarkerKind, MessageKey]> = [["hub3", "legendHub3"], ["hub2", "legendHub2"], ["sp", "legendSp"], ["os", "legendOs"], ["pass", "legendPass"]];
  return { title: translator.t("hoverStopClass"), items: order.filter(([kind]) => present.has(kind)).map(([kind, key]) => item({ kind: "marker", label: translator.t(key), markerKind: kind })) };
}

// Travel time and scenario rule notes
function ruleSection(network: CompiledNetwork, scene: Scene, state: ScenarioState, translator: Translator): LegendSection {
  const items: LegendItem[] = [];
  const sample = scene.metric === "raw" ? "3:37" : translator.formatDecimal(12.5, 1);
  items.push(item({ kind: "time", label: translator.t(scene.metric === "raw" ? "legendTimeRaw" : "legendTimeScheduled"), sampleText: sample }));
  if (state.mode === "uniform") {
    items.push(item({ kind: "note", label: translator.t("legendScenarioUniform", assignmentNames(state.uniform, translator)) }));
  } else {
    items.push(item({ kind: "note", label: translator.t("legendScenarioNational", assignmentNames(state.national, translator)) }));
    items.push(item({ kind: "note", label: translator.t("legendScenarioRegional", assignmentNames(state.regional, translator)) }));
  }
  const directionKey: MessageKey = state.direction === "forward" ? "directionForward" : state.direction === "reverse" ? "directionReverse" : "directionBoth";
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

// Complete legend of the current scene
export function buildLegend(network: CompiledNetwork, scene: Scene, state: ScenarioState, colorMode: ColorMode, translator: Translator): LegendSection[] {
  return [trackSection(scene, colorMode, translator), stationSection(scene, translator), ruleSection(network, scene, state, translator)].filter((section) => section.items.length > 0);
}
