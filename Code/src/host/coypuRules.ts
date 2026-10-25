// Port of the COYPU travel time rules (schedule_rules.py, batch_metrics.py) with the same operation order, so results match COYPU exactly
import type { PatternKey, ScheduleSettings } from "../core/model/types.ts";
import { patternKeys } from "../core/model/types.ts";

export type RoundingMode = "nearest" | "up" | "down";

const epsilon = 1e-9;
const defaultRoundingStepMin = 0.5;
const defaultMargin = { percent: 5, minutesPer100Km: 0, fixedMinutes: 0 };

// Distance a stop may miss the nearest simulated sample by, matching the COYPU vehicle report lookup
export const stopMatchToleranceM = 2;

export interface ScheduledTimes {
  scheduledOriginDestS: number | null;
  scheduledLegsS: number[];
  scheduledDwellsS: number[];
  scheduledRunningS: number | null;
  isLegRoundingRelaxed: boolean;
}

// One stop of a run as COYPU lists it: stationing in kilometres, dwell in seconds, name and an optional stop id
export interface RunStop {
  stationKm: number;
  dwellS: number;
  name: string;
  stopId: string;
}

export interface RunLeg {
  fromStop: RunStop;
  toStop: RunStop;
  fromStationKm: number;
  toStationKm: number;
  lengthKm: number;
  runTimeS: number | null;
  dwellAtToS: number;
}

// Non negative finite number from a stored value, the default when it is unreadable
function nonNegativeNumber(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

// Pattern key COYPU uses for a stored one, Os for anything unknown
export function normalizePatternKey(patternKey: unknown): PatternKey {
  return patternKeys.includes(patternKey as PatternKey) ? (patternKey as PatternKey) : "Os";
}

// Complete schedule settings merged over the COYPU defaults
export function normalizeScheduleSettings(raw: unknown): ScheduleSettings {
  const settings = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawMargins = settings["recoveryMargins"] && typeof settings["recoveryMargins"] === "object" ? (settings["recoveryMargins"] as Record<string, unknown>) : {};
  const recoveryMargins: ScheduleSettings["recoveryMargins"] = {};
  for (const patternKey of patternKeys) {
    const margin = rawMargins[patternKey] && typeof rawMargins[patternKey] === "object" ? (rawMargins[patternKey] as Record<string, unknown>) : {};
    recoveryMargins[patternKey] = {
      percent: nonNegativeNumber(margin["percent"] ?? defaultMargin.percent, defaultMargin.percent),
      minutesPer100Km: nonNegativeNumber(margin["minutesPer100Km"] ?? defaultMargin.minutesPer100Km, defaultMargin.minutesPer100Km),
      fixedMinutes: nonNegativeNumber(margin["fixedMinutes"] ?? defaultMargin.fixedMinutes, defaultMargin.fixedMinutes),
    };
  }
  const step = nonNegativeNumber(settings["roundingStepMin"], defaultRoundingStepMin);
  const mode = settings["roundingMode"];
  return { recoveryMargins, roundingStepMin: step > 0 ? step : defaultRoundingStepMin, roundingMode: mode === "up" || mode === "down" ? mode : "nearest" };
}

// Value quantised to the step once, nearest rounds half up rather than to the even neighbour
export function quantizeSeconds(valueS: number, stepS: number, roundingMode: string = "nearest"): number {
  if (stepS <= 0) return valueS;
  const ratio = valueS / stepS;
  const steps = roundingMode === "up" ? Math.ceil(ratio - epsilon) : roundingMode === "down" ? Math.floor(ratio + epsilon) : Math.floor(ratio + 0.5 + epsilon);
  return steps * stepS;
}

// Whole steps of the running time split over the legs by weight, none below its own minimum, null when impossible
export function apportionSteps(totalSteps: number, weights: readonly number[], minSteps: readonly number[]): { steps: number[]; ranking: number[] } | null {
  const legCount = weights.length;
  const minimums = [...minSteps];
  if (minimums.reduce((sum, value) => sum + value, 0) > totalSteps) return null;
  const shares = weights.map((weight) => totalSteps * weight);
  const steps = shares.map((share, index) => Math.max(minimums[index] as number, Math.floor(share + epsilon)));
  let excess = steps.reduce((sum, value) => sum + value, 0) - totalSteps;
  while (excess > 0) {
    let giveBack = -1;
    for (let index = 0; index < legCount; index += 1) {
      if ((steps[index] as number) <= (minimums[index] as number)) continue;
      if (giveBack < 0) {
        giveBack = index;
        continue;
      }
      const candidate = (shares[index] as number) - (steps[index] as number);
      const best = (shares[giveBack] as number) - (steps[giveBack] as number);
      if (candidate < best || (candidate === best && index > giveBack)) giveBack = index;
    }
    steps[giveBack] = (steps[giveBack] as number) - 1;
    excess -= 1;
  }
  const remainders = shares.map((share, index) => share - (steps[index] as number));
  const ranking = Array.from({ length: legCount }, (unused, index) => index).sort((left, right) => (remainders[right] as number) - (remainders[left] as number) || left - right);
  const missing = Math.max(totalSteps - steps.reduce((sum, value) => sum + value, 0), 0);
  for (let position = 0; position < missing; position += 1) {
    const index = ranking[position % legCount] as number;
    steps[index] = (steps[index] as number) + 1;
  }
  return { steps, ranking };
}

// Leg minimums in whole steps: each leg keeps its raw time rounded up while the steps allow it, otherwise the legs that lose the least by dropping to the step below give way first
export function legMinimumSteps(legTimesS: readonly number[], totalSteps: number, stepS: number): number[] {
  const minimums = legTimesS.map((runTimeS) => Math.ceil(runTimeS / stepS - epsilon));
  const floorSteps = legTimesS.map((runTimeS) => Math.floor(runTimeS / stepS + epsilon));
  const losses = legTimesS.map((runTimeS, index) => runTimeS - (floorSteps[index] as number) * stepS);
  const cheapestFirst = legTimesS.map((unused, index) => index).sort((left, right) => (losses[left] as number) - (losses[right] as number) || left - right);
  const total = () => minimums.reduce((sum, value) => sum + value, 0);
  for (const index of cheapestFirst) {
    if (total() <= totalSteps) break;
    minimums[index] = floorSteps[index] as number;
  }
  return total() > totalSteps ? legTimesS.map(() => 0) : minimums;
}

// Scheduled dwell of every intermediate stop in whole steps: the cumulative dwell rounded to the nearest step, the last stop takes what the total still needs
export function distributeDwellSteps(dwellsS: readonly number[], totalSteps: number, stepS: number): number[] {
  const steps: number[] = [];
  let reachedSteps = 0;
  let cumulativeS = 0;
  for (const dwellS of dwellsS) {
    cumulativeS += Math.max(dwellS, 0);
    const nextSteps = Math.min(Math.floor(cumulativeS / stepS + 0.5 + epsilon), totalSteps);
    steps.push(nextSteps - reachedSteps);
    reachedSteps = nextSteps;
  }
  if (steps.length > 0) steps[steps.length - 1] = (steps[steps.length - 1] as number) + totalSteps - reachedSteps;
  return steps;
}

// Scheduled origin to destination time, legs and intermediate dwells: margins on the running time, one rounding, every value a whole number of steps
export function computeScheduledTimes(legRunTimesS: readonly number[], intermediateDwellS: number, lengthKm: number, margin: { percent: number; minutesPer100Km: number; fixedMinutes: number }, roundingStepMin: number = defaultRoundingStepMin, roundingMode: string = "nearest", intermediateDwellsS: readonly number[] | null = null): ScheduledTimes {
  const legTimes = legRunTimesS.map((runTimeS) => Math.max(runTimeS, 0));
  if (legTimes.length === 0) return { scheduledOriginDestS: null, scheduledLegsS: [], scheduledDwellsS: [], scheduledRunningS: null, isLegRoundingRelaxed: false };
  const runningS = legTimes.reduce((sum, value) => sum + value, 0);
  const dwellS = Math.max(intermediateDwellS, 0);
  const stepS = Math.max(roundingStepMin, epsilon) * 60;
  const unroundedS = runningS * (1 + margin.percent / 100) + 60 * ((margin.minutesPer100Km * lengthKm) / 100 + margin.fixedMinutes) + dwellS;
  const roundedS = Math.max(quantizeSeconds(unroundedS, stepS, roundingMode), quantizeSeconds(dwellS, stepS, "up"));
  const availableS = roundedS - dwellS;
  const weights = runningS > 0 ? legTimes.map((runTimeS) => runTimeS / runningS) : legTimes.map(() => 1 / legTimes.length);
  const totalSteps = Math.max(Math.floor(availableS / stepS + epsilon), 0);
  const apportioned = apportionSteps(totalSteps, weights, legMinimumSteps(legTimes, totalSteps, stepS));
  const scheduledLegsS = (apportioned?.steps ?? legTimes.map(() => 0)).map((count) => count * stepS);
  // The fraction of a step the legs leave over belongs to the dwells, which take whole steps as well
  const dwellSteps = Math.max(Math.round(roundedS / stepS) - totalSteps, 0);
  const scheduledDwellsS = distributeDwellSteps(intermediateDwellsS ?? [dwellS], dwellSteps, stepS).map((count) => count * stepS);
  const isLegRoundingRelaxed = scheduledLegsS.some((scheduledLegS, index) => scheduledLegS < (legTimes[index] as number) - epsilon);
  return { scheduledOriginDestS: roundedS, scheduledLegsS, scheduledDwellsS, scheduledRunningS: totalSteps * stepS, isLegRoundingRelaxed };
}

// Scheduled values of legs with raw running times under the margins of one stopping pattern, null when a leg has no time
export function scheduleLegs(legs: ReadonlyArray<{ rawRunS: number | null; dwellAtToS: number | null; lengthKm: number | null }>, patternKey: unknown, scheduleSettings: unknown): ScheduledTimes | null {
  if (legs.length === 0 || legs.some((leg) => leg.rawRunS === null)) return null;
  const settings = normalizeScheduleSettings(scheduleSettings);
  const margin = settings.recoveryMargins[normalizePatternKey(patternKey)] ?? defaultMargin;
  const intermediateDwellsS = legs.slice(0, -1).map((leg) => leg.dwellAtToS || 0);
  const lengthKm = legs.reduce((sum, leg) => sum + (leg.lengthKm || 0), 0);
  return computeScheduledTimes(legs.map((leg) => leg.rawRunS as number), intermediateDwellsS.reduce((sum, value) => sum + value, 0), lengthKm, margin, settings.roundingStepMin, settings.roundingMode, intermediateDwellsS);
}

// Sample nearest to a stationing, the first of equally near ones like numpy argmin, -1 when it lies farther than the tolerance
function nearestSampleIndex(stationsM: ArrayLike<number>, stationKm: number, toleranceM: number): number {
  const targetM = stationKm * 1000;
  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < stationsM.length; index += 1) {
    const distance = Math.abs((stationsM[index] as number) - targetM);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }
  return Math.abs((stationsM[bestIndex] as number) - targetM) > toleranceM ? -1 : bestIndex;
}

// Cumulative time at the sample nearest to a stop, null when the stop lies outside the simulated range
export function lookupTimeAtStation(stationsM: ArrayLike<number>, timesS: ArrayLike<number>, stationKm: number, toleranceM = stopMatchToleranceM): number | null {
  if (stationsM.length === 0 || timesS.length === 0) return null;
  const index = nearestSampleIndex(stationsM, stationKm, toleranceM);
  return index < 0 ? null : (timesS[index] as number);
}

// Highest simulated speed in km/h between the samples nearest to two stops, null when either stop lies outside the run
export function legMaxSpeedKmh(stationsM: ArrayLike<number>, speedsMs: ArrayLike<number>, fromStationKm: number, toStationKm: number, toleranceM = stopMatchToleranceM): number | null {
  if (stationsM.length === 0 || speedsMs.length !== stationsM.length) return null;
  const fromIndex = nearestSampleIndex(stationsM, fromStationKm, toleranceM);
  const toIndex = nearestSampleIndex(stationsM, toStationKm, toleranceM);
  if (fromIndex < 0 || toIndex < 0) return null;
  let maxMs = -Infinity;
  for (let index = Math.min(fromIndex, toIndex); index <= Math.max(fromIndex, toIndex); index += 1) maxMs = Math.max(maxMs, speedsMs[index] as number);
  return maxMs * 3.6;
}

// Arrival before the dwell and departure after it at one stop
export function stopTiming(stationsM: ArrayLike<number>, timesS: ArrayLike<number>, stationKm: number, dwellS: number): { arrivalS: number | null; departureS: number | null } {
  const departureS = lookupTimeAtStation(stationsM, timesS, stationKm);
  if (departureS === null) return { arrivalS: null, departureS: null };
  return { arrivalS: Math.max(0, departureS - dwellS), departureS };
}

// Sign of the run along the stationing, negative when the train drives against it
export function runDirectionSign(stationsM: ArrayLike<number>): number {
  if (stationsM.length < 2) return 1;
  return (stationsM[stationsM.length - 1] as number) < (stationsM[0] as number) ? -1 : 1;
}

// Stops in the order the run reaches them, a stable sort keeps stops sharing a stationing in listed order
export function orderStopsForRun(stops: readonly RunStop[], stationsM: ArrayLike<number>): RunStop[] {
  const sign = runDirectionSign(stationsM);
  return stops.map((stop, index) => ({ stop, index })).sort((left, right) => sign * left.stop.stationKm - sign * right.stop.stationKm || left.index - right.index).map((entry) => entry.stop);
}

// Origin to destination time and one leg per pair of consecutive stops in run order, as the COYPU statistics show them
export function computeTravelTimeSectionDetails(stationsM: ArrayLike<number>, timesS: ArrayLike<number>, orderedStops: readonly RunStop[]): { originDestTimeS: number | null; legs: RunLeg[] } {
  const legs: RunLeg[] = [];
  if (stationsM.length === 0 || timesS.length === 0 || orderedStops.length < 2) return { originDestTimeS: null, legs };
  const first = orderedStops[0] as RunStop;
  const last = orderedStops[orderedStops.length - 1] as RunStop;
  const departureFirst = stopTiming(stationsM, timesS, first.stationKm, first.dwellS).departureS;
  const arrivalLast = stopTiming(stationsM, timesS, last.stationKm, last.dwellS).arrivalS;
  const originDestTimeS = departureFirst !== null && arrivalLast !== null ? arrivalLast - departureFirst : null;
  for (let index = 0; index < orderedStops.length - 1; index += 1) {
    const fromStop = orderedStops[index] as RunStop;
    const toStop = orderedStops[index + 1] as RunStop;
    const departure = stopTiming(stationsM, timesS, fromStop.stationKm, fromStop.dwellS).departureS;
    const arrival = stopTiming(stationsM, timesS, toStop.stationKm, toStop.dwellS).arrivalS;
    legs.push({ fromStop, toStop, fromStationKm: fromStop.stationKm, toStationKm: toStop.stationKm, lengthKm: Math.abs(toStop.stationKm - fromStop.stationKm), runTimeS: departure === null || arrival === null ? null : arrival - departure, dwellAtToS: toStop.dwellS });
  }
  return { originDestTimeS, legs };
}
