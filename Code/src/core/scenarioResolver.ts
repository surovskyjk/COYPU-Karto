// Chooses the stored COYPU result of every line from the uniform or the category based composite view, from the matrix or the classical simulation
import type { DirectionKey, LineCategory, NetworkLine, PatternKey, ScenarioSource, TierKey, TimeMetric, TravelScenario, VehicleKey } from "./model/types.ts";
import { patternKeys, tierKeys, vehicleClasses, vehicleNamePrefix } from "./model/types.ts";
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

// One choice of a scenario input with the number of lines that have a result for it together with the other selected values
export interface ChoiceCount<T extends string> {
  key: T;
  lineCount: number;
}

// Vehicles, stopping patterns and tiers the data offers for an assignment, and how many lines have the whole selection
export interface ScenarioChoices {
  vehicles: Array<ChoiceCount<VehicleKey>>;
  patterns: Array<ChoiceCount<PatternKey>>;
  tiers: Array<ChoiceCount<TierKey>>;
  lineCount: number;
  dataLineCount: number;
}

// Results COYPU computed for a line from one source
function okResults(line: NetworkLine, source: ScenarioSource): TravelScenario[] {
  return line.scenarios.filter((scenario) => scenario.source === source && scenario.status === "ok");
}

// Choices the stored results offer: every vehicle with a result, the patterns of the selected vehicle and the tiers of its selected pattern, the classical simulation offers only vehicles
export function scenarioChoices(lines: readonly NetworkLine[], assignment: ScenarioAssignment, source: ScenarioSource): ScenarioChoices {
  const results = lines.map((line) => okResults(line, source)).filter((list) => list.length > 0);
  const lineCount = (test: (scenario: TravelScenario) => boolean) => results.filter((list) => list.some(test)).length;
  const keys = new Set(results.flat().map((scenario) => scenario.vehicleKey));
  const vehicleKeys = [...vehicleClasses.filter((key) => keys.has(key)), ...[...keys].filter((key) => !(vehicleClasses as readonly string[]).includes(key)).sort(compareNatural)];
  const isVehicle = (scenario: TravelScenario) => vehicleMatches(scenario, assignment.vehicleClass);
  const vehicles = vehicleKeys.map((key) => ({ key, lineCount: lineCount((scenario) => vehicleMatches(scenario, key)) }));
  if (source === "classical") return { vehicles, patterns: [], tiers: [], lineCount: lineCount(isVehicle), dataLineCount: results.length };
  const patterns = patternKeys.map((key) => ({ key, lineCount: lineCount((scenario) => isVehicle(scenario) && scenario.pattern === key) }));
  const tiers = tierKeys.map((key) => ({ key, lineCount: lineCount((scenario) => isVehicle(scenario) && scenario.pattern === assignment.pattern && scenario.tier === key) }));
  const selected = lineCount((scenario) => isVehicle(scenario) && scenario.pattern === assignment.pattern && scenario.tier === assignment.tier);
  return { vehicles, patterns, tiers, lineCount: selected, dataLineCount: results.length };
}

// The current choice when the data has it, otherwise the one most lines have, the nearest to the current one in list order among equals
function bestChoice<T extends string>(choices: ReadonlyArray<ChoiceCount<T>>, current: T): T {
  if (choices.some((choice) => choice.key === current && choice.lineCount > 0)) return current;
  const currentIndex = Math.max(choices.findIndex((choice) => choice.key === current), 0);
  const ranked = choices.map((choice, index) => ({ choice, index })).filter((entry) => entry.choice.lineCount > 0).sort((left, right) => right.choice.lineCount - left.choice.lineCount || Math.abs(left.index - currentIndex) - Math.abs(right.index - currentIndex) || left.index - right.index);
  return ranked[0]?.choice.key ?? current;
}

// Assignment moved onto a vehicle, pattern and tier the stored results have, unchanged when they already have it or no data is loaded
export function fitAssignment(lines: readonly NetworkLine[], assignment: ScenarioAssignment, source: ScenarioSource): ScenarioAssignment {
  let next = { ...assignment, vehicleClass: bestChoice(scenarioChoices(lines, assignment, source).vehicles, assignment.vehicleClass) };
  if (source === "classical") return next;
  next = { ...next, pattern: bestChoice(scenarioChoices(lines, next, source).patterns, next.pattern) };
  return { ...next, tier: bestChoice(scenarioChoices(lines, next, source).tiers, next.tier) };
}

// Lines an assignment of the scenario state applies to: all of them, or those of one category with every line as the fallback
export function assignmentLines(lines: readonly NetworkLine[], category: LineCategory | null, uncategorizedAs: LineCategory): readonly NetworkLine[] {
  if (!category) return lines;
  const matching = lines.filter((line) => effectiveCategoryOf(line, uncategorizedAs) === category);
  return matching.length > 0 ? matching : lines;
}

// Scenario state whose every assignment and line override names a vehicle, pattern and tier the loaded data has
export function fitScenarioToData(state: ScenarioState, lines: readonly NetworkLine[], uncategorizedAs: LineCategory): ScenarioState {
  const source: ScenarioSource = state.source === "classical" ? "classical" : "matrix";
  const lineOverrides: Record<string, ScenarioAssignment> = {};
  for (const [lineId, override] of Object.entries(state.lineOverrides)) {
    const line = lines.find((candidate) => candidate.lineId === lineId);
    lineOverrides[lineId] = line ? fitAssignment([line], override, sourceOf(override)) : override;
  }
  return {
    ...state,
    uniform: fitAssignment(lines, state.uniform, source),
    national: fitAssignment(assignmentLines(lines, "national", uncategorizedAs), state.national, source),
    regional: fitAssignment(assignmentLines(lines, "regional", uncategorizedAs), state.regional, source),
    lineOverrides,
  };
}
