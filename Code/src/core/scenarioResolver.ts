// Chooses the stored COYPU result of every line from the uniform or the category based composite view, from the matrix or the classical simulation
import type { DirectionKey, LineCategory, NetworkLine, PatternKey, ScenarioSource, TierKey, TimeMetric, TravelScenario, VehicleKey } from "./model/types.ts";
import { vehicleClasses, vehicleNamePrefix } from "./model/types.ts";
import { compareNatural } from "./text.ts";

// Vehicle, stopping pattern and tier of one assignment; the classical source takes pattern and tier from the stored simulation
export interface ScenarioAssignment {
  vehicleClass: VehicleKey;
  pattern: PatternKey;
  tier: TierKey;
  source?: ScenarioSource;
}

export type DirectionMode = DirectionKey | "both";

export interface ScenarioState {
  mode: "uniform" | "composite";
  source?: ScenarioSource;
  uniform: ScenarioAssignment;
  national: ScenarioAssignment;
  regional: ScenarioAssignment;
  direction: DirectionMode;
  metric: TimeMetric;
  lineOverrides: Record<string, ScenarioAssignment>;
  hiddenLineIds: string[];
  visibleCategories: LineCategory[];
}

export interface ResolvedLine {
  line: NetworkLine;
  assignment: ScenarioAssignment;
  effectiveCategory: LineCategory;
  scenarios: Partial<Record<DirectionKey, TravelScenario>>;
}

export const defaultScenarioState: ScenarioState = {
  mode: "uniform",
  source: "matrix",
  uniform: { vehicleClass: "BEMU", pattern: "Os", tier: "150" },
  national: { vehicleClass: "Expres", pattern: "Sp", tier: "150" },
  regional: { vehicleClass: "RS1", pattern: "Os", tier: "150" },
  direction: "forward",
  metric: "scheduled",
  lineOverrides: {},
  hiddenLineIds: [],
  visibleCategories: ["national", "regional", "unspecified"],
};

// Key of a stored scenario matrix cell for one assignment and direction
export function scenarioKeyOf(assignment: ScenarioAssignment, direction: DirectionKey): string {
  return `matrix|${assignment.tier}|${assignment.vehicleClass}|${assignment.pattern}|${direction}`;
}

// Source of an assignment, the scenario matrix unless it says otherwise
export function sourceOf(assignment: ScenarioAssignment): ScenarioSource {
  return assignment.source === "classical" ? "classical" : "matrix";
}

// True when a stored scenario belongs to the selected vehicle: a baseline class or one vehicle by name
export function vehicleMatches(scenario: TravelScenario, vehicle: VehicleKey): boolean {
  return vehicle.startsWith(vehicleNamePrefix) ? scenario.vehicleName === vehicle.slice(vehicleNamePrefix.length) : scenario.vehicleKey === vehicle;
}

// Category a line is treated as, uncategorized lines follow the configured fallback
export function effectiveCategoryOf(line: NetworkLine, uncategorizedAs: LineCategory): LineCategory {
  return line.category === "unspecified" ? uncategorizedAs : line.category;
}

// Assignment of one line: a per-line override wins, otherwise the uniform or the category assignment with the global source
export function assignmentForLine(state: ScenarioState, line: NetworkLine, uncategorizedAs: LineCategory): ScenarioAssignment {
  const override = state.lineOverrides[line.lineId];
  if (override) return { ...override, source: sourceOf(override) };
  const base = state.mode === "uniform" ? state.uniform : effectiveCategoryOf(line, uncategorizedAs) === "national" ? state.national : state.regional;
  return { ...base, source: state.source === "classical" ? "classical" : "matrix" };
}

// Directions requested by a direction mode
export function directionsOf(mode: DirectionMode): DirectionKey[] {
  return mode === "both" ? ["forward", "reverse"] : [mode];
}

// Stored matrix cell with an ok status for an assignment and direction, or undefined when COYPU has none
export function findScenario(line: NetworkLine, assignment: ScenarioAssignment, direction: DirectionKey): TravelScenario | undefined {
  return line.scenarios.find((candidate) => candidate.source === "matrix" && candidate.status === "ok" && candidate.direction === direction && candidate.tier === assignment.tier && candidate.pattern === assignment.pattern && vehicleMatches(candidate, assignment.vehicleClass));
}

// Classical simulation of the selected vehicle with an ok status, in the direction, tier and pattern it was run
export function findClassicalScenario(line: NetworkLine, vehicle: VehicleKey): TravelScenario | undefined {
  return line.scenarios.find((candidate) => candidate.source === "classical" && candidate.status === "ok" && vehicleMatches(candidate, vehicle));
}

// Resolve every visible line of the network for the current scenario state
export function resolveLines(lines: readonly NetworkLine[], state: ScenarioState, uncategorizedAs: LineCategory): ResolvedLine[] {
  const hidden = new Set(state.hiddenLineIds);
  const resolved: ResolvedLine[] = [];
  for (const line of lines) {
    if (hidden.has(line.lineId)) continue;
    const effectiveCategory = effectiveCategoryOf(line, uncategorizedAs);
    if (!state.visibleCategories.includes(line.category) && !state.visibleCategories.includes(effectiveCategory)) continue;
    const assignment = assignmentForLine(state, line, uncategorizedAs);
    const scenarios: Partial<Record<DirectionKey, TravelScenario>> = {};
    if (sourceOf(assignment) === "classical") {
      const scenario = findClassicalScenario(line, assignment.vehicleClass);
      if (scenario) scenarios[scenario.direction] = scenario;
    } else {
      for (const direction of directionsOf(state.direction)) {
        const scenario = findScenario(line, assignment, direction);
        if (scenario) scenarios[direction] = scenario;
      }
    }
    resolved.push({ line, assignment, effectiveCategory, scenarios });
  }
  return resolved;
}

// Vehicles a user can choose: the baseline classes, then every other vehicle of the data by name
export function vehicleChoices(lines: readonly NetworkLine[]): VehicleKey[] {
  const named = new Set<string>();
  for (const line of lines) for (const scenario of line.scenarios) if (scenario.vehicleKey.startsWith(vehicleNamePrefix)) named.add(scenario.vehicleKey);
  return [...vehicleClasses, ...[...named].sort(compareNatural)];
}
