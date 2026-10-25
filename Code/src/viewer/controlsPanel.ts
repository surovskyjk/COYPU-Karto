// Scenario, metric, direction, colour mode and layer controls shared by the studio and the exported map
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import type { BasemapLayerKey, CompiledNetwork, LineCategory, PatternKey, ProjectedBasemap, ScenarioSource, TierKey, TimeMetric, VehicleKey } from "../core/model/types.ts";
import { basemapLayerKeys, patternKeys, tierKeys, vehicleClasses } from "../core/model/types.ts";
import { vehicleName } from "../core/render/legendModel.ts";
import type { DisplayState } from "../core/render/scene.ts";
import { colorModes, defaultLayerVisibility } from "../core/render/styles.ts";
import type { ColorMode, ViewMode } from "../core/render/styles.ts";
import { vehicleChoices } from "../core/scenarioResolver.ts";
import type { DirectionMode, ScenarioAssignment, ScenarioState } from "../core/scenarioResolver.ts";
import { fieldRow, h, segmented, selectBox } from "./dom.ts";

export interface ControlsContext {
  translator: Translator;
  network: CompiledNetwork | null;
  basemap: ProjectedBasemap | null;
  scenario: ScenarioState;
  display: DisplayState;
  onChange: (scenario: ScenarioState, display: DisplayState) => void;
}

const layerMessages: Record<BasemapLayerKey, MessageKey> = { border: "layerBorder", regions: "layerRegions", districts: "layerDistricts", municipalities: "layerMunicipalities", rivers: "layerRivers", highways: "layerHighways" };
const colorMessages: Record<ColorMode, MessageKey> = { classic: "colorClassic", category: "colorCategory", vehicle: "colorVehicle", efficiency: "colorEfficiency", electrification: "colorElectrification" };

// Tiers present in the loaded network, all tiers when nothing is loaded
function availableTiers(network: CompiledNetwork | null): TierKey[] {
  const present = new Set(network?.lines.flatMap((line) => line.tiers) ?? []);
  const tiers = tierKeys.filter((tier) => present.has(tier));
  return tiers.length > 0 ? tiers : [...tierKeys];
}

// Vehicle input listing the baseline classes and, as a list when present, every other vehicle of the data by name
function vehicleField(assignment: ScenarioAssignment, context: ControlsContext, onChange: (next: ScenarioAssignment) => void): HTMLElement {
  const choices = vehicleChoices(context.network?.lines ?? []);
  const options = choices.map((vehicle): [string, string] => [vehicle, vehicleName(vehicle, context.translator)]);
  const onPick = (value: string) => onChange({ ...assignment, vehicleClass: value as VehicleKey });
  const control = choices.length > vehicleClasses.length ? selectBox(options, assignment.vehicleClass, onPick) : segmented(options, assignment.vehicleClass, onPick);
  return fieldRow(context.translator.t("fieldVehicle"), control);
}

// Vehicle, pattern and tier inputs of one assignment, the classical simulation needs only the vehicle
function assignmentFields(assignment: ScenarioAssignment, context: ControlsContext, isClassical: boolean, onChange: (next: ScenarioAssignment) => void): HTMLElement[] {
  const t = context.translator.t;
  const patternOptions = patternKeys.map((pattern): [string, string] => [pattern, t(`patternShort${pattern}` as MessageKey)]);
  const tierOptions = availableTiers(context.network).map((tier): [string, string] => [tier, t(`tier${tier}` as MessageKey)]);
  if (isClassical) return [vehicleField(assignment, context, onChange)];
  return [
    vehicleField(assignment, context, onChange),
    fieldRow(t("fieldPattern"), segmented(patternOptions, assignment.pattern, (value) => onChange({ ...assignment, pattern: value as PatternKey }))),
    fieldRow(t("fieldTier"), selectBox(tierOptions, assignment.tier, (value) => onChange({ ...assignment, tier: value as TierKey }))),
  ];
}

// Number of lines with a stored classical simulation and of all lines
function classicalCoverage(network: CompiledNetwork | null): { count: number; total: number } {
  const lines = network?.lines ?? [];
  return { count: lines.filter((line) => line.scenarios.some((scenario) => scenario.source === "classical" && scenario.status === "ok")).length, total: lines.length };
}

// Build the complete controls panel, rebuilding itself when the scenario mode changes
export function buildControlsPanel(context: ControlsContext): HTMLElement {
  const panel = h("div", { className: "kartoPanel" });
  let scenario = context.scenario;
  let display = context.display;
  const emit = () => context.onChange(scenario, display);
  const render = () => {
    const t = context.translator.t;
    panel.innerHTML = "";
    const viewMode: ViewMode = display.viewMode ?? "travelTimes";
    const viewSection = h("div", { className: "kartoSection" }, [h("div", { className: "kartoSectionTitle", text: t("fieldView") })]);
    viewSection.append(segmented([["travelTimes", t("viewTravelTimes")], ["network", t("viewNetwork")]], viewMode, (value) => {
      display = { ...display, viewMode: value as ViewMode };
      emit();
      render();
    }));
    if (viewMode === "network") {
      const timesInput = h("input", { attributes: { type: "checkbox" } });
      timesInput.checked = display.showTimesInNetwork === true;
      timesInput.addEventListener("change", () => {
        display = { ...display, showTimesInNetwork: timesInput.checked };
        emit();
        render();
      });
      viewSection.append(h("label", { className: "kartoCheck" }, [timesInput, h("span", { text: t("showTimesInNetwork") })]));
    }
    panel.append(viewSection);
    const scenarioSection = h("div", { className: "kartoSection" }, [h("div", { className: "kartoSectionTitle", text: t("panelScenario") })]);
    const isClassical = scenario.source === "classical";
    scenarioSection.append(fieldRow(t("fieldSource"), segmented([["matrix", t("sourceMatrix")], ["classical", t("sourceClassical")]], isClassical ? "classical" : "matrix", (value) => {
      scenario = { ...scenario, source: value as ScenarioSource };
      emit();
      render();
    })));
    if (isClassical) {
      const coverage = classicalCoverage(context.network);
      scenarioSection.append(h("p", { className: "kartoHint", text: t("sourceClassicalHint", coverage) }));
    }
    scenarioSection.append(segmented([["uniform", t("scenarioUniform")], ["composite", t("scenarioComposite")]], scenario.mode, (value) => {
      scenario = { ...scenario, mode: value as ScenarioState["mode"] };
      emit();
      render();
    }));
    if (scenario.mode === "uniform") {
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("scenarioAll") }), ...assignmentFields(scenario.uniform, context, isClassical, (next) => { scenario = { ...scenario, uniform: next }; emit(); })]));
    } else {
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("categoryNationalLines") }), ...assignmentFields(scenario.national, context, isClassical, (next) => { scenario = { ...scenario, national: next }; emit(); })]));
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("categoryRegionalLines") }), ...assignmentFields(scenario.regional, context, isClassical, (next) => { scenario = { ...scenario, regional: next }; emit(); })]));
    }
    scenarioSection.append(fieldRow(t("fieldMetric"), segmented([["scheduled", t("metricScheduled")], ["raw", t("metricRaw")]], scenario.metric, (value) => { scenario = { ...scenario, metric: value as TimeMetric }; emit(); })));
    if (!isClassical) scenarioSection.append(fieldRow(t("fieldDirection"), selectBox([["forward", t("directionForward")], ["reverse", t("directionReverse")], ["both", t("directionBoth")]], scenario.direction, (value) => { scenario = { ...scenario, direction: value as DirectionMode }; emit(); })));
    if (viewMode === "travelTimes" || display.showTimesInNetwork) panel.append(scenarioSection);

    const displaySection = h("div", { className: "kartoSection" }, [h("div", { className: "kartoSectionTitle", text: t("panelDisplay") })]);
    const categoryChecks = h("div");
    for (const [category, key] of [["national", "categoryNationalLines"], ["regional", "categoryRegionalLines"]] as Array<[LineCategory, MessageKey]>) {
      const input = h("input", { attributes: { type: "checkbox" } });
      input.checked = scenario.visibleCategories.includes(category);
      input.addEventListener("change", () => {
        const others = scenario.visibleCategories.filter((candidate) => candidate !== category && candidate !== "unspecified");
        const visible = input.checked ? [...others, category] : others;
        scenario = { ...scenario, visibleCategories: visible.includes("regional") ? [...visible, "unspecified"] : visible };
        emit();
      });
      categoryChecks.append(h("label", { className: "kartoCheck" }, [input, h("span", { text: t(key) })]));
    }
    displaySection.append(fieldRow(t("fieldVisibleCategories"), categoryChecks));
    if (viewMode === "travelTimes") displaySection.append(fieldRow(t("fieldColorMode"), selectBox(colorModes.map((mode): [string, string] => [mode, t(colorMessages[mode])]), display.colorMode, (value) => { display = { ...display, colorMode: value as ColorMode }; emit(); })));
    panel.append(displaySection);

    const layerSection = h("div", { className: "kartoSection" }, [h("div", { className: "kartoSectionTitle", text: t("panelLayers") })]);
    for (const key of basemapLayerKeys) {
      const layer = context.basemap?.layers.find((candidate) => candidate.key === key);
      const firstLod = layer ? [layer.lods.lod1, layer.lods.lod2, layer.lods.lod3].findIndex((features) => features.length > 0) + 1 : 0;
      const isBuilt = firstLod > 0;
      const input = h("input", { attributes: { type: "checkbox", "data-layer": key } });
      input.checked = isBuilt && (display.layers[key] ?? defaultLayerVisibility[key]);
      input.disabled = !isBuilt;
      input.addEventListener("change", () => {
        display = { ...display, layers: { ...display.layers, [key]: input.checked } };
        emit();
      });
      const lodHint = firstLod > 1 ? h("span", { className: "kartoCheckHint", text: t("layerFromLod", { lod: firstLod }) }) : null;
      layerSection.append(h("label", { className: `kartoCheck${isBuilt ? "" : " isDisabled"}`, attributes: isBuilt ? {} : { title: t("layerNotBuilt") } }, [input, h("span", { text: t(layerMessages[key]) }), lodHint]));
    }
    panel.append(layerSection);
  };
  render();
  return panel;
}
