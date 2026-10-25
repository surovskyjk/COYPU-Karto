// Scenario resolver tests: uniform and composite views, per-line overrides, filters and missing cells
import { describe, expect, it } from "vitest";
import { defaultScenarioState, resolveLines } from "../../src/core/scenarioResolver.ts";
import type { ScenarioState } from "../../src/core/scenarioResolver.ts";
import { compileSources, loadSyntheticSources } from "./helpers.ts";

const network = compileSources(await loadSyntheticSources());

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
    for (const entry of resolved) {
      const expected = entry.line.category === "national" ? "Expres" : "RS1";
      expect(entry.assignment.vehicleClass).toBe(expected);
      expect(entry.scenarios.forward?.pattern).toBe(entry.line.category === "national" ? "Ex" : "Os");
    }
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
