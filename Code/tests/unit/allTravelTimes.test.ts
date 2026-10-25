// Tests of every stored travel time: COYPU rules, vehicles chosen by name, classical results on the map and the COYPU matrix CSV
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NetworkLine } from "../../src/core/model/types.ts";
import { buildScene } from "../../src/core/render/scene.ts";
import { defaultScenarioState, resolveLines, vehicleChoices } from "../../src/core/scenarioResolver.ts";
import type { ScenarioState } from "../../src/core/scenarioResolver.ts";
import { apportionSteps, computeScheduledTimes, lookupTimeAtStation, quantizeSeconds } from "../../src/host/coypuRules.ts";
import { vehicleKeysOf } from "../../src/host/lineSource.ts";
import { loadVehicleAliases } from "../../src/host/config.ts";
import { matrixCsv } from "../../src/studio/travelTimesView.ts";
import { compileSources, loadFixtureSource, referencePath } from "./helpers.ts";

const network = compileSources([await loadFixtureSource()]);
const line = network.lines[0] as NetworkLine;
const display = { colorMode: "classic" as const, layers: {}, locale: "cs-CZ", uncategorizedAs: "regional" as const };

describe("COYPU rules", () => {
  it("quantises once per mode and rounds half up", () => {
    expect(quantizeSeconds(45, 30)).toBe(60);
    expect(quantizeSeconds(44.9, 30)).toBe(30);
    expect(quantizeSeconds(31, 30, "up")).toBe(60);
    expect(quantizeSeconds(59, 30, "down")).toBe(30);
  });

  it("apportions whole steps by weight without going below a leg minimum", () => {
    const result = apportionSteps(10, [0.5, 0.3, 0.2], [4, 3, 2]);
    expect(result?.steps).toEqual([5, 3, 2]);
    expect(apportionSteps(5, [0.5, 0.5], [3, 3])).toBeNull();
  });

  it("adds the margin to the running time only and splits the rounded total over the legs", () => {
    const scheduled = computeScheduledTimes([200, 100], 30, 5, { percent: 5, minutesPer100Km: 0, fixedMinutes: 0 }, 0.5, "nearest");
    expect(scheduled.scheduledOriginDestS).toBe(360);
    expect((scheduled.scheduledLegsS[0] ?? 0) + (scheduled.scheduledLegsS[1] ?? 0) + 30).toBe(360);
  });

  it("finds the time of a stop on the nearest sample within two metres only", () => {
    expect(lookupTimeAtStation([0, 1000, 2000], [0, 50, 100], 1.0015)).toBe(50);
    expect(lookupTimeAtStation([0, 1000, 2000], [0, 50, 100], 1.003)).toBeNull();
  });
});

describe("vehicles", () => {
  it("keeps every vehicle: the first of a class takes the class, other and duplicate vehicles their name", () => {
    const keys = vehicleKeysOf(new Map([[0, "DMU BR 650 (CD 840)"], [1, "Stadler Regio-Shuttle RS1"], [2, "Pendolino 680"], [3, ""]]), loadVehicleAliases());
    expect([...keys.values()].map((vehicle) => vehicle.vehicleKey)).toEqual(["RS1", "name:Stadler Regio-Shuttle RS1", "name:Pendolino 680", "name:#4"]);
  });

  it("offers the baseline classes and resolves a vehicle chosen by name", () => {
    const renamed: NetworkLine = { ...line, scenarios: line.scenarios.map((scenario) => (scenario.vehicleKey === "BEMU" ? { ...scenario, vehicleKey: "name:Generic BEMU", vehicleClass: "other" } : scenario)) };
    expect(vehicleChoices([renamed])).toEqual(["RS1", "BEMU", "Expres", "name:Generic BEMU"]);
    const state: ScenarioState = { ...defaultScenarioState, uniform: { vehicleClass: "name:Generic BEMU", pattern: "Os", tier: "150" } };
    expect(resolveLines([renamed], state, "regional")[0]?.scenarios.forward?.vehicleName).toBe("Generic BEMU");
  });
});

describe("classical simulation on the map", () => {
  const classicalState: ScenarioState = { ...defaultScenarioState, source: "classical", direction: "reverse", uniform: { vehicleClass: "RS1", pattern: "Ex", tier: "TTP" } };

  it("shows the stored run of the chosen vehicle whatever tier, pattern and direction are selected", () => {
    const resolved = resolveLines(network.lines, classicalState, "regional")[0];
    expect(resolved?.scenarios.forward?.source).toBe("classical");
    expect(resolved?.scenarios.reverse).toBeUndefined();
    const scene = buildScene(network, null, { ...classicalState, metric: "raw" }, display, 3);
    expect(scene.timeLabels.map((label) => label.text)).toEqual(["03:33", "02:39", "02:41", "03:54", "02:26"]);
    const scheduled = buildScene(network, null, classicalState, display, 1);
    expect(scheduled.timeLabels.map((label) => label.text)).toEqual(["18:00"]);
    expect(scene.segments.every((segment) => segment.source === "classical" && segment.tier === "150")).toBe(true);
  });

  it("lets a per-line override pick the classical run while the rest uses the matrix", () => {
    const state: ScenarioState = { ...defaultScenarioState, lineOverrides: { [line.lineId]: { vehicleClass: "BEMU", pattern: "Os", tier: "150", source: "classical" } } };
    expect(resolveLines(network.lines, state, "regional")[0]?.scenarios.forward?.source).toBe("classical");
    expect(resolveLines(network.lines, defaultScenarioState, "regional")[0]?.scenarios.forward?.source).toBe("matrix");
  });
});

describe("scenario matrix CSV", () => {
  it("writes the same CSV as the COYPU scenario matrix export", () => {
    const reference = JSON.parse(readFileSync(referencePath, "utf8")) as { matrixCsv: string };
    expect(matrixCsv(line)).toBe(reference.matrixCsv);
  });
});
