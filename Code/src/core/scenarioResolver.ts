// Chooses the stored COYPU scenario of every line from the uniform or the category based composite view
import type { DirectionKey, LineCategory, NetworkLine, PatternKey, TierKey, TimeMetric, TravelScenario, VehicleClass } from "./model/types.ts";

export interface ScenarioAssignment {
  vehicleClass: VehicleClass;
  pattern: PatternKey;
  tier: TierKey;
}

export type DirectionMode = DirectionKey | "both";

export interface ScenarioState {
  mode: "uniform" | "composite";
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
  uniform: { vehicleClass: "BEMU", pattern: "Os", tier: "150" },
  national: { vehicleClass: "Expres", pattern: "Sp", tier: "150" },
  regional: { vehicleClass: "RS1", pattern: "Os", tier: "150" },
  direction: "forward",
  metric: "scheduled",
  lineOverrides: {},
  hiddenLineIds: [],
  visibleCategories: ["national", "regional", "unspecified"],
};

// Key of a stored scenario for one assignment and direction
export function scenarioKeyOf(assignment: ScenarioAssignment, direction: DirectionKey): string {
  return `${assignment.tier}|${assignment.vehicleClass}|${assignment.pattern}|${direction}`;
}

// Category a line is treated as, uncategorized lines follow the configured fallback
export function effectiveCategoryOf(line: NetworkLine, uncategorizedAs: LineCategory): LineCategory {
  return line.category === "unspecified" ? uncategorizedAs : line.category;
}

// Assignment of one line: a per-line override wins, otherwise the uniform or the category assignment
export function assignmentForLine(state: ScenarioState, line: NetworkLine, uncategorizedAs: LineCategory): ScenarioAssignment {
  const override = state.lineOverrides[line.lineId];
  if (override) return override;
  if (state.mode === "uniform") return state.uniform;
  return effectiveCategoryOf(line, uncategorizedAs) === "national" ? state.national : state.regional;
}

// Directions requested by a direction mode
export function directionsOf(mode: DirectionMode): DirectionKey[] {
  return mode === "both" ? ["forward", "reverse"] : [mode];
}

// Stored scenario with an ok status for an assignment and direction, or undefined when COYPU has none
export function findScenario(line: NetworkLine, assignment: ScenarioAssignment, direction: DirectionKey): TravelScenario | undefined {
  const key = scenarioKeyOf(assignment, direction);
  const scenario = line.scenarios.find((candidate) => candidate.scenarioKey === key);
  return scenario && scenario.status === "ok" ? scenario : undefined;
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
    for (const direction of directionsOf(state.direction)) {
      const scenario = findScenario(line, assignment, direction);
      if (scenario) scenarios[direction] = scenario;
    }
    resolved.push({ line, assignment, effectiveCategory, scenarios });
  }
  return resolved;
}
