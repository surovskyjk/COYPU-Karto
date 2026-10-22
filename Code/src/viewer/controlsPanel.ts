// Scenario, metric, direction, colour mode and layer controls shared by the studio and the exported map
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import type { BasemapLayerKey, CompiledNetwork, LineCategory, PatternKey, ProjectedBasemap, TierKey, TimeMetric, VehicleClass } from "../core/model/types.ts";
import { basemapLayerKeys, patternKeys, tierKeys, vehicleClasses } from "../core/model/types.ts";
import type { DisplayState } from "../core/render/scene.ts";
import { colorModes } from "../core/render/styles.ts";
import type { ColorMode, ViewMode } from "../core/render/styles.ts";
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

const layerMessages: Record<BasemapLayerKey, MessageKey> = { border: "layerBorder", regions: "layerRegions", rivers: "layerRivers", highways: "layerHighways", municipalities: "layerMunicipalities" };
const colorMessages: Record<ColorMode, MessageKey> = { classic: "colorClassic", category: "colorCategory", vehicle: "colorVehicle", efficiency: "colorEfficiency", electrification: "colorElectrification" };

// Tiers present in the loaded network, all tiers when nothing is loaded
function availableTiers(network: CompiledNetwork | null): TierKey[] {
  const present = new Set(network?.lines.flatMap((line) => line.tiers) ?? []);
  const tiers = tierKeys.filter((tier) => present.has(tier));
  return tiers.length > 0 ? tiers : [...tierKeys];
}

// Vehicle, pattern and tier inputs of one assignment
function assignmentFields(assignment: ScenarioAssignment, context: ControlsContext, onChange: (next: ScenarioAssignment) => void): HTMLElement[] {
  const t = context.translator.t;
  const vehicleOptions = vehicleClasses.map((vehicleClass): [string, string] => [vehicleClass, t(`vehicle${vehicleClass}` as MessageKey)]);
  const patternOptions = patternKeys.map((pattern): [string, string] => [pattern, t(`patternShort${pattern}` as MessageKey)]);
  const tierOptions = availableTiers(context.network).map((tier): [string, string] => [tier, t(`tier${tier}` as MessageKey)]);
  return [
    fieldRow(t("fieldVehicle"), segmented(vehicleOptions, assignment.vehicleClass, (value) => onChange({ ...assignment, vehicleClass: value as VehicleClass }))),
    fieldRow(t("fieldPattern"), segmented(patternOptions, assignment.pattern, (value) => onChange({ ...assignment, pattern: value as PatternKey }))),
    fieldRow(t("fieldTier"), selectBox(tierOptions, assignment.tier, (value) => onChange({ ...assignment, tier: value as TierKey }))),
  ];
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
    scenarioSection.append(segmented([["uniform", t("scenarioUniform")], ["composite", t("scenarioComposite")]], scenario.mode, (value) => {
      scenario = { ...scenario, mode: value as ScenarioState["mode"] };
      emit();
      render();
    }));
    if (scenario.mode === "uniform") {
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("scenarioAll") }), ...assignmentFields(scenario.uniform, context, (next) => { scenario = { ...scenario, uniform: next }; emit(); })]));
    } else {
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("categoryNationalLines") }), ...assignmentFields(scenario.national, context, (next) => { scenario = { ...scenario, national: next }; emit(); })]));
      scenarioSection.append(h("div", { className: "kartoGroup" }, [h("div", { className: "kartoGroupTitle", text: t("categoryRegionalLines") }), ...assignmentFields(scenario.regional, context, (next) => { scenario = { ...scenario, regional: next }; emit(); })]));
    }
    scenarioSection.append(fieldRow(t("fieldMetric"), segmented([["scheduled", t("metricScheduled")], ["raw", t("metricRaw")]], scenario.metric, (value) => { scenario = { ...scenario, metric: value as TimeMetric }; emit(); })));
    scenarioSection.append(fieldRow(t("fieldDirection"), selectBox([["forward", t("directionForward")], ["reverse", t("directionReverse")], ["both", t("directionBoth")]], scenario.direction, (value) => { scenario = { ...scenario, direction: value as DirectionMode }; emit(); })));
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
      const isBuilt = Boolean(layer && (layer.lods.lod1.length > 0 || layer.lods.lod2.length > 0 || layer.lods.lod3.length > 0));
      const input = h("input", { attributes: { type: "checkbox" } });
      input.checked = isBuilt && display.layers[key];
      input.disabled = !isBuilt;
      input.addEventListener("change", () => {
        display = { ...display, layers: { ...display.layers, [key]: input.checked } };
        emit();
      });
      layerSection.append(h("label", { className: `kartoCheck${isBuilt ? "" : " isDisabled"}`, attributes: isBuilt ? {} : { title: t("layerNotBuilt") } }, [input, h("span", { text: t(layerMessages[key]) })]));
    }
    panel.append(layerSection);
  };
  render();
  return panel;
}
