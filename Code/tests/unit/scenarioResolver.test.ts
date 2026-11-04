// Scenario resolver tests: uniform and composite views, per-line overrides, filters, missing cells and the choices the data offers
import { describe, expect, it } from "vitest";
import type { NetworkLine } from "../../src/core/model/types.ts";
import { categoryAssignment, defaultScenarioState, fitAssignment, fitScenarioToData, isCategoryVisible, lineCategoriesOf, resolveLines, scenarioChoices, withCategoryAssignment, withCategoryVisible } from "../../src/core/scenarioResolver.ts";
import type { ScenarioState } from "../../src/core/scenarioResolver.ts";
import { compileSources, loadFixtureSource, loadSyntheticSources } from "./helpers.ts";

const network = compileSources(await loadSyntheticSources());
const fixtureLine = compileSources([await loadFixtureSource()]).lines[0] as NetworkLine;

describe("resolveLines", () => {
  it("applies one assignment to every line in the uniform view", () => {
    const resolved = resolveLines(network.lines, defaultScenarioState, "regional");
    expect(resolved).toHaveLength(network.lines.length);
    for (const entry of resolved) {
      expect(entry.assignment).toEqual({ ...defaultScenarioState.uniform, source: "matrix" });
      expect(entry.scenarios.forward?.vehicleClass).toBe("BEMU");
    }
  });

  it("assigns national and regional lines independently in the composite view", () => {
    const state: ScenarioState = { ...defaultScenarioState, mode: "composite", national: { vehicleClass: "Expres", pattern: "Ex", tier: "150" }, regional: { vehicleClass: "RS1", pattern: "Os", tier: "TTP" } };
    const resolved = resolveLines(network.lines, state, "regional");
    expect(resolved.some((entry) => entry.line.category === "tent")).toBe(true);
    for (const entry of resolved) {
      const isMain = entry.line.category === "national" || entry.line.category === "tent";
      expect(entry.assignment.vehicleClass).toBe(isMain ? "Expres" : "RS1");
      expect(entry.scenarios.forward?.pattern).toBe(isMain ? "Ex" : "Os");
    }
  });

  it("gives TEN-T and user-defined lines their own assignment once one is set", () => {
    const base: ScenarioState = { ...defaultScenarioState, mode: "composite", national: { vehicleClass: "Expres", pattern: "Ex", tier: "150" }, regional: { vehicleClass: "RS1", pattern: "Os", tier: "TTP" } };
    const state = withCategoryAssignment(withCategoryAssignment(base, "tent", { vehicleClass: "BEMU", pattern: "Sp", tier: "150" }), "custom:Příměstská", { vehicleClass: "BEMU", pattern: "Os", tier: "TTP" });
    expect(categoryAssignment(base, "tent")).toBe(base.national);
    expect(categoryAssignment(base, "custom:Příměstská")).toBe(base.regional);
    const byCategory = new Map(resolveLines(network.lines, state, "regional").map((entry) => [entry.line.category, entry.assignment]));
    expect(byCategory.get("tent")).toMatchObject({ vehicleClass: "BEMU", pattern: "Sp" });
    expect(byCategory.get("custom:Příměstská")).toMatchObject({ vehicleClass: "BEMU", pattern: "Os" });
    expect(byCategory.get("national")).toMatchObject({ vehicleClass: "Expres", pattern: "Ex" });
    expect(lineCategoriesOf(network.lines)).toEqual(["tent", "national", "regional", "custom:Příměstská"]);
  });

  it("hides and shows the lines of each category, reading the visible categories of older settings", () => {
    const categories = lineCategoriesOf(network.lines);
    const hidden = withCategoryVisible(defaultScenarioState, "tent", false, categories);
    expect(hidden.hiddenCategories).toEqual(["tent"]);
    expect(resolveLines(network.lines, hidden, "regional").some((entry) => entry.line.category === "tent")).toBe(false);
    expect(withCategoryVisible(hidden, "tent", true, categories).hiddenCategories).toEqual([]);
    const legacy: ScenarioState = { ...defaultScenarioState, visibleCategories: ["regional", "unspecified"] };
    expect(isCategoryVisible(legacy, "national")).toBe(false);
    expect(isCategoryVisible(legacy, "tent")).toBe(false);
    expect(isCategoryVisible(legacy, "custom:Příměstská")).toBe(true);
    const migrated = withCategoryVisible(legacy, "custom:Příměstská", false, categories);
    expect(migrated.hiddenCategories).toEqual(["tent", "national", "custom:Příměstská"]);
    expect(migrated.visibleCategories).toBeUndefined();
  });

  it("lets a per-line override win and hides filtered lines", () => {
    const target = network.lines[0];
    if (!target) throw new Error("no line");
    const state: ScenarioState = { ...defaultScenarioState, lineOverrides: { [target.lineId]: { vehicleClass: "RS1", pattern: "Sp", tier: "TTP" } }, hiddenLineIds: [network.lines[1]?.lineId ?? ""] };
    const resolved = resolveLines(network.lines, state, "regional");
    expect(resolved).toHaveLength(network.lines.length - 1);
    expect(resolved.find((entry) => entry.line.lineId === target.lineId)?.assignment.pattern).toBe("Sp");
  });

  it("leaves a direction empty when COYPU has no ok cell for it", () => {
    const state: ScenarioState = { ...defaultScenarioState, uniform: { vehicleClass: "Expres", pattern: "Os", tier: "150" } };
    const regional = resolveLines(network.lines, state, "regional").filter((entry) => entry.line.category === "regional");
    expect(regional.length).toBeGreaterThan(0);
    for (const entry of regional) expect(entry.scenarios.forward).toBeUndefined();
  });

  it("returns both directions when requested", () => {
    const resolved = resolveLines(network.lines, { ...defaultScenarioState, direction: "both" }, "regional");
    expect(resolved.every((entry) => entry.scenarios.forward && entry.scenarios.reverse)).toBe(true);
  });
});

describe("choices the data offers", () => {
  it("offers only the vehicles, patterns and tiers with results, leaving out tiers the vehicles are not certified for", () => {
    const choices = scenarioChoices([fixtureLine], { vehicleClass: "BEMU", pattern: "Os", tier: "150" }, "matrix");
    expect(choices.vehicles.map((choice) => choice.key)).toEqual(["RS1", "BEMU", "Expres"]);
    expect(choices.patterns.filter((choice) => choice.lineCount > 0).map((choice) => choice.key)).toEqual(["Os", "Sp", "Ex"]);
    expect(choices.tiers.filter((choice) => choice.lineCount > 0).map((choice) => choice.key)).toEqual(["100", "130", "150"]);
    expect([choices.lineCount, choices.dataLineCount]).toEqual([1, 1]);
  });

  it("counts the lines that have results for the whole selection", () => {
    const choices = scenarioChoices(network.lines, { vehicleClass: "Expres", pattern: "Sp", tier: "150" }, "matrix");
    expect(choices.dataLineCount).toBe(network.lines.length);
    expect(choices.lineCount).toBeGreaterThan(0);
    expect(choices.lineCount).toBeLessThan(choices.dataLineCount);
  });

  it("moves a selection without results onto the nearest one the data has", () => {
    expect(fitAssignment([fixtureLine], { vehicleClass: "Expres", pattern: "Os", tier: "K" }, "matrix")).toEqual({ vehicleClass: "Expres", pattern: "Os", tier: "150" });
    expect(fitAssignment([fixtureLine], { vehicleClass: "name:Unknown", pattern: "Sp", tier: "130" }, "matrix")).toEqual({ vehicleClass: "RS1", pattern: "Sp", tier: "130" });
    const withoutEx = { ...fixtureLine, scenarios: fixtureLine.scenarios.filter((scenario) => scenario.pattern !== "Ex") };
    expect(scenarioChoices([withoutEx], { vehicleClass: "BEMU", pattern: "Ex", tier: "150" }, "matrix").patterns.find((choice) => choice.key === "Ex")?.lineCount).toBe(0);
    expect(fitAssignment([withoutEx], { vehicleClass: "BEMU", pattern: "Ex", tier: "150" }, "matrix").pattern).toBe("Sp");
    expect(fitAssignment([fixtureLine], { vehicleClass: "BEMU", pattern: "Os", tier: "130" }, "matrix")).toEqual({ vehicleClass: "BEMU", pattern: "Os", tier: "130" });
  });

  it("offers the classical simulation only for the vehicles that ran it", () => {
    const choices = scenarioChoices([fixtureLine], { vehicleClass: "Expres", pattern: "Os", tier: "150" }, "classical");
    expect(choices.vehicles.map((choice) => choice.key)).toEqual(["RS1", "BEMU"]);
    expect(fitAssignment([fixtureLine], { vehicleClass: "Expres", pattern: "Os", tier: "150" }, "classical").vehicleClass).toBe("RS1");
  });

  it("fits every assignment and line override of a scenario state and keeps a state the data already has", () => {
    const state: ScenarioState = { ...defaultScenarioState, uniform: { vehicleClass: "BEMU", pattern: "Os", tier: "K" }, lineOverrides: { [fixtureLine.lineId]: { vehicleClass: "RS1", pattern: "Ex", tier: "TTP", source: "matrix" } } };
    const fitted = fitScenarioToData(state, [fixtureLine], "regional");
    expect(fitted.uniform.tier).toBe("150");
    expect(fitted.lineOverrides[fixtureLine.lineId]).toEqual({ vehicleClass: "RS1", pattern: "Ex", tier: "100", source: "matrix" });
    expect(fitScenarioToData(fitted, [fixtureLine], "regional")).toEqual(fitted);
    expect(fitScenarioToData(state, [], "regional")).toEqual(state);
  });
});
