// Scenario, metric, direction, colour mode and layer controls shared by the studio and the exported map
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import type { BasemapLayerKey, CompiledNetwork, LineCategory, NetworkLine, PatternKey, ProjectedBasemap, ScenarioSource, TierKey, TimeMetric, VehicleKey } from "../core/model/types.ts";
import { basemapLayerKeys, tierKeys, vehicleClasses } from "../core/model/types.ts";
import { vehicleName } from "../core/render/legendModel.ts";
import type { DisplayState } from "../core/render/scene.ts";
import { colorModes, defaultLayerVisibility } from "../core/render/styles.ts";
import type { ColorMode, ViewMode } from "../core/render/styles.ts";
import { categoryLabel } from "../core/lineCategories.ts";
import { assignmentLines, categoryAssignment, fitScenarioToData, isCategoryVisible, lineCategoriesOf, scenarioChoices, vehicleChoices, withCategoryAssignment, withCategoryVisible } from "../core/scenarioResolver.ts";
import type { DirectionMode, ScenarioAssignment, ScenarioChoices, ScenarioState } from "../core/scenarioResolver.ts";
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

// Vehicle input listing the vehicles with stored results: the baseline classes as buttons, as a list when other vehicles are present
function vehicleField(assignment: ScenarioAssignment, choices: ScenarioChoices, context: ControlsContext, onChange: (next: ScenarioAssignment) => void): HTMLElement {
  const withData = choices.vehicles.filter((choice) => choice.lineCount > 0).map((choice) => choice.key);
  const vehicles = withData.length > 0 ? withData : vehicleChoices(context.network?.lines ?? []);
  const options = vehicles.map((vehicle): [string, string] => [vehicle, vehicleName(vehicle, context.translator)]);
  const onPick = (value: string) => onChange({ ...assignment, vehicleClass: value as VehicleKey });
  const isList = vehicles.length > vehicleClasses.length || vehicles.some((vehicle) => !(vehicleClasses as readonly string[]).includes(vehicle));
  return fieldRow(context.translator.t("fieldVehicle"), isList ? selectBox(options, assignment.vehicleClass, onPick) : segmented(options, assignment.vehicleClass, onPick));
}

// Vehicle, pattern and tier inputs of one assignment offering only what the stored results contain, the classical simulation needs only the vehicle
function assignmentFields(assignment: ScenarioAssignment, lines: readonly NetworkLine[], context: ControlsContext, isClassical: boolean, onChange: (next: ScenarioAssignment) => void): HTMLElement[] {
  const t = context.translator.t;
  const choices = scenarioChoices(lines, assignment, isClassical ? "classical" : "matrix");
  const coverage = choices.dataLineCount > 0 && choices.lineCount < choices.dataLineCount ? h("p", { className: "kartoHint", text: t("scenarioCoverage", { count: choices.lineCount, total: choices.dataLineCount }) }) : null;
  if (isClassical) return [vehicleField(assignment, choices, context, onChange), ...(coverage ? [coverage] : [])];
  const patternOptions = choices.patterns.map((choice): [string, string] => [choice.key, t(`patternShort${choice.key}` as MessageKey)]);
  const missingPatterns = new Map(choices.patterns.filter((choice) => choice.lineCount === 0).map((choice) => [choice.key, t("choiceNoData")]));
  const tiers = choices.dataLineCount > 0 ? choices.tiers.filter((choice) => choice.lineCount > 0).map((choice) => choice.key) : [...tierKeys];
  const tierOptions = tiers.map((tier): [string, string] => [tier, t(`tier${tier}` as MessageKey)]);
  return [
    vehicleField(assignment, choices, context, onChange),
    fieldRow(t("fieldPattern"), segmented(patternOptions, assignment.pattern, (value) => onChange({ ...assignment, pattern: value as PatternKey }), choices.dataLineCount > 0 ? missingPatterns : new Map())),
    fieldRow(t("fieldTier"), selectBox(tierOptions, assignment.tier, (value) => onChange({ ...assignment, tier: value as TierKey }))),
    ...(coverage ? [coverage] : []),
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
  const lines = context.network?.lines ?? [];
  // A changed vehicle, pattern, tier or source moves the other inputs onto results the data has, and the inputs show the outcome
  const changeScenario = (next: ScenarioState) => {
    scenario = fitScenarioToData(next, lines, display.uncategorizedAs);
    emit();
    render();
  };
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
    scenarioSection.append(fieldRow(t("fieldSource"), segmented([["matrix", t("sourceMatrix")], ["classical", t("sourceClassical")]], isClassical ? "classical" : "matrix", (value) => changeScenario({ ...scenario, source: value as ScenarioSource }))));
    if (isClassical) {
      const coverage = classicalCoverage(context.network);
      scenarioSection.append(h("p", { className: "kartoHint", text: t("sourceClassicalHint", coverage) }));
    }
    scenarioSection.append(segmented([["uniform", t("scenarioUniform")], ["composite", t("scenarioComposite")]], scenario.mode, (value) => changeScenario({ ...scenario, mode: value as ScenarioState["mode"] })));
    if (scenario.mode === "uniform") {
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("scenarioAll") }), ...assignmentFields(scenario.uniform, lines, context, isClassical, (next) => changeScenario({ ...scenario, uniform: next }))]));
    } else {
      const present = lineCategoriesOf(lines, display.uncategorizedAs);
      for (const category of present.length > 0 ? present : (["national", "regional"] as LineCategory[])) {
        const group = h("div", { className: "kartoGroup", attributes: { "data-category": category } }, [h("div", { className: "kartoGroupTitle", text: categoryLabel(category, context.translator, true) })]);
        group.append(...assignmentFields(categoryAssignment(scenario, category), assignmentLines(lines, category, display.uncategorizedAs), context, isClassical, (next) => changeScenario(withCategoryAssignment(scenario, category, next))));
        scenarioSection.append(group);
      }
    }
    scenarioSection.append(fieldRow(t("fieldMetric"), segmented([["scheduled", t("metricScheduled")], ["raw", t("metricRaw")]], scenario.metric, (value) => { scenario = { ...scenario, metric: value as TimeMetric }; emit(); })));
    if (!isClassical) scenarioSection.append(fieldRow(t("fieldDirection"), selectBox([["forward", t("directionForward")], ["reverse", t("directionReverse")], ["both", t("directionBoth")]], scenario.direction, (value) => { scenario = { ...scenario, direction: value as DirectionMode }; emit(); })));
    if (viewMode === "travelTimes" || display.showTimesInNetwork) panel.append(scenarioSection);

    const displaySection = h("div", { className: "kartoSection" }, [h("div", { className: "kartoSectionTitle", text: t("panelDisplay") })]);
    const categoryChecks = h("div");
    const dataCategories = lineCategoriesOf(lines);
    for (const category of dataCategories.length > 0 ? dataCategories : (["national", "regional"] as LineCategory[])) {
      const input = h("input", { attributes: { type: "checkbox", "data-category": category } });
      input.checked = isCategoryVisible(scenario, category);
      input.addEventListener("change", () => {
        scenario = withCategoryVisible(scenario, category, input.checked, dataCategories);
        emit();
      });
      categoryChecks.append(h("label", { className: "kartoCheck" }, [input, h("span", { text: categoryLabel(category, context.translator, true) })]));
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
