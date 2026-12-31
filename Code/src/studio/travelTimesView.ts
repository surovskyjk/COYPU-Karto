// Travel times tab of the studio: every stored COYPU result of a line, as the scenario matrix and as the classical track statistics
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import type { CompiledNetwork, DirectionKey, NetworkLine, PatternKey, TierKey, TravelScenario } from "../core/model/types.ts";
import { patternKeys, tierKeys } from "../core/model/types.ts";
import { compareNatural } from "../core/text.ts";
import { roundHalfEven } from "../core/travelTimes.ts";
import { h, segmented, selectBox } from "../viewer/dom.ts";
import { formatRunningTime, runningTimeUnit } from "./studioTexts.ts";

export interface TravelTimesContext {
  translator: Translator;
  network: CompiledNetwork;
}

type ViewKey = "matrix" | "classical";
type ValueMode = "raw" | "scheduled";

// Columns of the COYPU scenario matrix CSV export, one row per leg
export const matrixCsvColumns = ["scenarioId", "profileKey", "vehicleIndex", "vehicleName", "patternKey", "direction", "directionLabel", "status", "rawTotalRunS", "rawOriginDestS", "rawRunningS", "dwellTotalS", "scheduledOriginDestS", "fromStopId", "toStopId", "fromStationingKm", "toStationingKm", "lengthKm", "rawRunS", "scheduledRunS", "dwellAtToS"] as const;

const statusMessages: Record<string, MessageKey> = { notCertified: "timesStatusNotCertified", zeroSpeedSection: "timesStatusZeroSpeed", noTrackData: "timesStatusNoTrackData", tooFewStops: "timesStatusTooFewStops", trainTooLong: "timesStatusTrainTooLong" };

// Value rounded like Python's round to the given decimals, written like Python's float repr
function pythonNumber(value: number | null, decimals: number): string {
  if (value === null || !Number.isFinite(value)) return "";
  const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
}

// Integer text of a value rounded half to even, like Python's format with no decimals
function halfEven(value: number | null): string {
  return value === null ? "–" : String(roundHalfEven(value));
}

// One CSV field quoted like Python's csv module does when it holds a separator, a quote or a line break
function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

// Matrix scenarios of a line in the order COYPU runs them: pattern, tier, direction, vehicle
function matrixOrder(line: NetworkLine): TravelScenario[] {
  return line.scenarios
    .filter((scenario) => scenario.source === "matrix")
    .sort((left, right) => patternKeys.indexOf(left.pattern) - patternKeys.indexOf(right.pattern) || tierKeys.indexOf(left.tier) - tierKeys.indexOf(right.tier) || (left.direction === right.direction ? 0 : left.direction === "forward" ? -1 : 1) || left.vehicleIndex - right.vehicleIndex);
}

// CSV text of the scenario matrix of a line with the columns and rounding of the COYPU export
export function matrixCsv(line: NetworkLine): string {
  const rows: string[][] = [[...matrixCsvColumns]];
  for (const scenario of matrixOrder(line)) {
    const runs = scenario.legs.filter((leg) => leg.rawRunS !== null).map((leg) => leg.rawRunS as number);
    const cellValues = [
      `${scenario.tier}|v${scenario.vehicleIndex}|${scenario.pattern}|${scenario.direction}`, scenario.tier, String(scenario.vehicleIndex), scenario.vehicleName, scenario.pattern, scenario.direction, scenario.directionLabel, scenario.status,
      pythonNumber(scenario.rawTotalRunS, 1), pythonNumber(scenario.rawOriginDestS, 1), scenario.legs.length > 0 ? pythonNumber(runs.reduce((sum, value) => sum + value, 0), 1) : "",
      scenario.legs.length > 0 ? pythonNumber(scenario.legs.slice(0, -1).reduce((sum, leg) => sum + leg.dwellAtToS, 0), 1) : "", pythonNumber(scenario.scheduledOriginDestS, 1),
    ];
    if (scenario.legs.length === 0) rows.push([...cellValues, "", "", "", "", "", "", "", ""]);
    for (const leg of scenario.legs) rows.push([...cellValues, leg.fromStopId, leg.toStopId, pythonNumber(leg.fromStationingKm, 5), pythonNumber(leg.toStationingKm, 5), pythonNumber(leg.lengthKm, 5), pythonNumber(leg.rawRunS, 1), pythonNumber(leg.scheduledRunS, 1), pythonNumber(leg.dwellAtToS, 1)]);
  }
  return `${rows.map((row) => row.map(csvField).join(",")).join("\n")}\n`;
}

export class TravelTimesView {
  readonly root = h("div", { className: "studioData studioTimes" });
  private context: TravelTimesContext;
  private lineId = "";
  private view: ViewKey = "matrix";
  private valueMode: ValueMode = "raw";
  private direction: DirectionKey = "forward";
  private selectedCell: { vehicleIndex: number; pattern: PatternKey; tier: TierKey } | null = null;
  private classicalVehicle = -1;

  constructor(context: TravelTimesContext) {
    this.context = context;
    this.render();
  }

  // Replace the network and redraw, keeping the chosen line and view when it still exists
  update(context: TravelTimesContext): void {
    this.context = context;
    this.render();
  }

  // Show one line, used when the user asks for its travel times elsewhere in the studio
  showLine(lineId: string): void {
    this.lineId = lineId;
    this.selectedCell = null;
    this.render();
  }

  // Lines sorted by number with the current one first chosen when none is
  private lines(): NetworkLine[] {
    return [...this.context.network.lines].sort((left, right) => compareNatural(left.lineNumber || left.lineId, right.lineNumber || right.lineId) || compareNatural(left.lineId, right.lineId));
  }

  // Caption of a stop of a line as COYPU writes it, its name or its stationing
  private stopCaption(line: NetworkLine, stopId: string): string {
    const stop = line.stops.find((candidate) => candidate.stopId === stopId);
    return stop ? stop.stopName || this.context.translator.t("timesPlace", { km: this.context.translator.formatDecimal(stop.stationingKm, 3) }) : stopId;
  }

  // Display text of a stored time, the COYPU no data text when missing
  private timeText(seconds: number | null, hasHours: boolean): string {
    return seconds === null ? this.context.translator.t("timesNoData") : formatRunningTime(seconds, hasHours);
  }

  // Display text of a stored time standing alone with its unit
  private timeValue(seconds: number | null): string {
    return seconds === null ? this.context.translator.t("timesNoData") : this.context.translator.formatTimeValue(seconds);
  }

  // Text of a result that has no times, from its COYPU status
  private statusText(status: string): string {
    const key = statusMessages[status];
    return key ? this.context.translator.t(key) : status;
  }

  // Whole tab: toolbar with the line, the view and the export, then the chosen view
  private render(): void {
    const t = this.context.translator.t;
    const lines = this.lines();
    this.root.innerHTML = "";
    this.root.append(h("div", { className: "studioH2", text: t("tabTimes") }));
    if (lines.length === 0) {
      this.root.append(h("p", { text: t("dataEmpty") }));
      return;
    }
    const line = lines.find((candidate) => candidate.lineId === this.lineId) ?? (lines[0] as NetworkLine);
    this.lineId = line.lineId;
    const lineSelect = selectBox(lines.map((candidate): [string, string] => [candidate.lineId, `${candidate.lineNumber || candidate.lineId} · ${candidate.lineName}`]), line.lineId, (value) => this.showLine(value));
    lineSelect.setAttribute("aria-label", t("timesLine"));
    const viewToggle = segmented([["matrix", t("timesViewMatrix")], ["classical", t("timesViewClassical")]], this.view, (value) => {
      this.view = value as ViewKey;
      this.render();
    });
    const exportButton = h("button", { className: "studioButton isSecondary", text: t("timesExportCsv"), attributes: { type: "button", "data-action": "exportMatrixCsv" }, onClick: () => this.downloadCsv(line) });
    exportButton.disabled = !line.scenarios.some((scenario) => scenario.source === "matrix");
    this.root.append(h("div", { className: "studioToolbar" }, [
      h("label", { className: "studioToolbarField isWide" }, [h("span", { text: t("timesLine") }), lineSelect]),
      h("div", { className: "studioToolbarField" }, [h("span", { text: t("timesView") }), viewToggle]),
      exportButton,
    ]));
    this.root.append(h("p", { className: "kartoHint", text: t("timesHint") }));
    if (this.view === "matrix") this.renderMatrix(line);
    else this.renderClassical(line);
  }

  // COYPU scenario matrix: tiers across, vehicle and pattern down, then the legs of the chosen cell
  private renderMatrix(line: NetworkLine): void {
    const translator = this.context.translator;
    const t = translator.t;
    const scenarios = line.scenarios.filter((scenario) => scenario.source === "matrix");
    if (scenarios.length === 0) {
      this.root.append(h("p", { className: "studioEmpty", text: t("timesNoMatrix") }));
      return;
    }
    const ordered = [...line.stops].sort((left, right) => left.stationingKm - right.stationingKm);
    const low = ordered[0]?.stopName ?? "";
    const high = ordered[ordered.length - 1]?.stopName ?? "";
    const valueSelect = selectBox([["raw", t("timesValueRaw")], ["scheduled", t("timesValueScheduled")]], this.valueMode, (value) => {
      this.valueMode = value as ValueMode;
      this.render();
    });
    const directionSelect = selectBox([["forward", `${t("timesForward")}: ${low} → ${high}`], ["reverse", `${t("timesReverse")}: ${high} → ${low}`]], this.direction, (value) => {
      this.direction = value as DirectionKey;
      this.render();
    });
    this.root.append(h("div", { className: "studioToolbar" }, [
      h("label", { className: "studioToolbarField" }, [h("span", { text: t("timesValues") }), valueSelect]),
      h("label", { className: "studioToolbarField isWide" }, [h("span", { text: t("fieldDirection") }), directionSelect]),
    ]));
    if (line.travelTimesStatus === "stale") this.root.append(h("p", { className: "studioWarnings", text: t("timesStale") }));
    const tiers = tierKeys.filter((tier) => scenarios.some((scenario) => scenario.tier === tier));
    const rows: Array<{ vehicleIndex: number; vehicleName: string; pattern: PatternKey }> = [];
    for (const vehicleIndex of [...new Set(scenarios.map((scenario) => scenario.vehicleIndex))].sort((left, right) => left - right)) {
      const vehicleName = scenarios.find((scenario) => scenario.vehicleIndex === vehicleIndex)?.vehicleName ?? "";
      for (const pattern of patternKeys) if (scenarios.some((scenario) => scenario.vehicleIndex === vehicleIndex && scenario.pattern === pattern)) rows.push({ vehicleIndex, vehicleName, pattern });
    }
    const cellOf = (vehicleIndex: number, pattern: PatternKey, tier: TierKey) => scenarios.find((scenario) => scenario.vehicleIndex === vehicleIndex && scenario.pattern === pattern && scenario.tier === tier && scenario.direction === this.direction);
    const cellSeconds = (scenario: TravelScenario) => (this.valueMode === "raw" ? scenario.rawOriginDestS : scenario.scheduledOriginDestS);
    const matrixUnit = runningTimeUnit(Math.max(0, ...scenarios.filter((scenario) => scenario.direction === this.direction && scenario.status === "ok").map((scenario) => cellSeconds(scenario) ?? 0)));
    const hasHours = matrixUnit === "h:min:s";
    if (!this.selectedCell || !cellOf(this.selectedCell.vehicleIndex, this.selectedCell.pattern, this.selectedCell.tier)) this.selectedCell = null;
    const head = h("thead", {}, [h("tr", {}, [h("th", { text: `${t(this.valueMode === "raw" ? "timesValueRaw" : "timesValueScheduled")} [${matrixUnit}]` }), ...tiers.map((tier) => h("th", { className: "isNumber", text: t(`tier${tier}` as MessageKey).split(" ")[0] ?? tier }))])]);
    const body = h("tbody");
    for (const row of rows) {
      const cells = tiers.map((tier) => {
        const scenario = cellOf(row.vehicleIndex, row.pattern, tier);
        const value = !scenario ? "–" : scenario.status !== "ok" ? this.statusText(scenario.status) : this.timeText(cellSeconds(scenario), hasHours);
        const isSelected = this.selectedCell?.vehicleIndex === row.vehicleIndex && this.selectedCell.pattern === row.pattern && this.selectedCell.tier === tier;
        const button = h("button", { className: `studioMatrixCell${isSelected ? " isSelected" : ""}`, text: value, attributes: { type: "button", "data-tier": tier, "data-vehicle": String(row.vehicleIndex), "data-pattern": row.pattern } });
        button.disabled = !scenario;
        button.addEventListener("click", () => {
          this.selectedCell = { vehicleIndex: row.vehicleIndex, pattern: row.pattern, tier };
          this.render();
        });
        return h("td", { className: "isNumber" }, [button]);
      });
      body.append(h("tr", {}, [h("th", { className: "studioRowHead", text: `${row.vehicleName} · ${t(`pattern${row.pattern}` as MessageKey)}` }), ...cells]));
    }
    this.root.append(h("div", { className: "studioTableScroll isCompact" }, [h("table", { className: "studioTable studioMatrix" }, [head, body])]));
    const selected = this.selectedCell ? cellOf(this.selectedCell.vehicleIndex, this.selectedCell.pattern, this.selectedCell.tier) : undefined;
    if (!selected) {
      this.root.append(h("p", { className: "kartoHint", text: t("timesPickCell") }));
      return;
    }
    const info = [selected.vehicleName, t(`pattern${selected.pattern}` as MessageKey), t(`tier${selected.tier}` as MessageKey).split(" ")[0] ?? "", selected.directionLabel].filter((part) => part.length > 0).join(" · ");
    this.root.append(h("div", { className: "studioCellInfo", text: info }));
    this.root.append(this.legsTable(line, selected));
    if (selected.isLegRoundingRelaxed) this.root.append(h("p", { className: "kartoHint", text: t("timesRelaxed") }));
  }

  // Legs of one result with length, raw and timetable time, dwell, timetable dwell and highest speed, the destination dwell left out like in COYPU
  private legsTable(line: NetworkLine, scenario: TravelScenario): HTMLElement {
    const t = this.context.translator.t;
    const rawTotal = scenario.legs.reduce((sum, leg) => sum + (leg.rawRunS ?? 0), 0);
    const scheduledTotal = scenario.scheduledOriginDestS === null ? null : scenario.legs.reduce((sum, leg) => sum + (leg.scheduledRunS ?? 0), 0);
    const unit = runningTimeUnit(Math.max(rawTotal, scheduledTotal ?? 0));
    const hasHours = unit === "h:min:s";
    const head = h("thead", {}, [h("tr", {}, [t("timesColSegment"), t("timesColLength"), t("timesColRaw", { unit }), t("timesColScheduled", { unit }), t("timesColDwell"), t("timesColScheduledDwell"), t("timesColMaxSpeed")].map((title, index) => h("th", { className: index > 0 ? "isNumber" : "", text: title })))]);
    const body = h("tbody");
    scenario.legs.forEach((leg, index) => {
      const isLast = index === scenario.legs.length - 1;
      body.append(h("tr", {}, [
        h("td", { text: `${this.stopCaption(line, leg.fromStopId)} → ${this.stopCaption(line, leg.toStopId)}` }),
        h("td", { className: "isNumber", text: this.context.translator.formatDecimal(leg.lengthKm, 3) }),
        h("td", { className: "isNumber", text: this.timeText(leg.rawRunS, hasHours) }),
        h("td", { className: "isNumber", text: this.timeText(leg.scheduledRunS, hasHours) }),
        h("td", { className: "isNumber", text: isLast ? "–" : halfEven(leg.dwellAtToS) }),
        h("td", { className: "isNumber", text: isLast ? "–" : halfEven(leg.scheduledDwellAtToS) }),
        h("td", { className: "isNumber", text: halfEven(leg.maxSpeedKmh) }),
      ]));
    });
    if (scenario.legs.length > 0) {
      body.append(h("tr", { className: "isTotal" }, [
        h("td", { text: t("timesTotal") }),
        h("td", { className: "isNumber", text: this.context.translator.formatDecimal(scenario.legs.reduce((sum, leg) => sum + leg.lengthKm, 0), 3) }),
        h("td", { className: "isNumber", text: this.timeText(rawTotal, hasHours) }),
        h("td", { className: "isNumber", text: this.timeText(scheduledTotal, hasHours) }),
        h("td", { className: "isNumber", text: halfEven(scenario.legs.slice(0, -1).reduce((sum, leg) => sum + leg.dwellAtToS, 0)) }),
        h("td", { className: "isNumber", text: scheduledTotal === null ? "–" : halfEven(scenario.legs.slice(0, -1).reduce((sum, leg) => sum + (leg.scheduledDwellAtToS ?? 0), 0)) }),
        h("td", { className: "isNumber", text: halfEven(scenario.legs.some((leg) => leg.maxSpeedKmh === null) ? null : Math.max(...scenario.legs.map((leg) => leg.maxSpeedKmh as number))) }),
      ]));
    }
    return h("div", { className: "studioTableScroll isCompact" }, [h("table", { className: "studioTable studioLegs" }, [head, body])]);
  }

  // COYPU track statistics of the classical simulation: total, origin to destination, timetable time and inter-station times per vehicle
  private renderClassical(line: NetworkLine): void {
    const t = this.context.translator.t;
    const runs = line.scenarios.filter((scenario) => scenario.source === "classical").sort((left, right) => left.vehicleIndex - right.vehicleIndex);
    if (runs.length === 0) {
      this.root.append(h("p", { className: "studioEmpty", text: t("timesNoClassical") }));
      return;
    }
    const run = runs.find((candidate) => candidate.vehicleIndex === this.classicalVehicle) ?? (runs[0] as TravelScenario);
    this.classicalVehicle = run.vehicleIndex;
    const vehicleSelect = selectBox(runs.map((candidate): [string, string] => [String(candidate.vehicleIndex), `${t("fieldVehicle")} ${candidate.vehicleIndex + 1}: ${candidate.vehicleName}`]), String(run.vehicleIndex), (value) => {
      this.classicalVehicle = Number(value);
      this.render();
    });
    this.root.append(h("div", { className: "studioToolbar" }, [h("label", { className: "studioToolbarField isWide" }, [h("span", { text: t("fieldVehicle") }), vehicleSelect])]));
    const patternDirection = `${t("timesPattern")} ${run.pattern}, ${t(run.direction === "reverse" ? "directionReverseShort" : "directionForwardShort")}`;
    this.root.append(h("div", { className: "studioCellInfo", text: [t(`tier${run.tier}` as MessageKey), run.directionLabel].filter((part) => part.length > 0).join(" · ") }));
    if (run.status !== "ok") {
      this.root.append(h("p", { className: "studioEmpty", text: this.statusText(run.status) }));
      return;
    }
    const card = (caption: string, value: string, note: string) => h("div", { className: "studioCard" }, [h("div", { className: "studioCardValue", text: value }), h("div", { className: "studioCardCaption", text: caption }), note ? h("div", { className: "studioCardNote", text: note }) : null]);
    this.root.append(h("div", { className: "studioCards" }, [
      card(t("timesTotalRun"), this.timeValue(run.rawTotalRunS), ""),
      card(t("timesOriginDest"), this.timeValue(run.rawOriginDestS), patternDirection),
      card(t("timesScheduledOriginDest"), this.timeValue(run.scheduledOriginDestS), patternDirection),
    ]));
    this.root.append(h("div", { className: "studioH2 isSpaced", text: t("timesInterstation") }));
    const unit = runningTimeUnit(Math.max(0, ...run.legs.map((leg) => Math.max(leg.rawRunS ?? 0, leg.scheduledRunS ?? 0))));
    const hasHours = unit === "h:min:s";
    const head = h("thead", {}, [h("tr", {}, [h("th", { text: t("timesColSegment") }), h("th", { className: "isNumber", text: t("timesColTravel", { unit }) }), h("th", { className: "isNumber", text: t("timesColScheduled", { unit }) }), h("th", { className: "isNumber", text: t("timesColMaxSpeed") })])]);
    const body = h("tbody", {}, run.legs.map((leg) => h("tr", {}, [
      h("td", { text: `${this.stopCaption(line, leg.fromStopId)} → ${this.stopCaption(line, leg.toStopId)}` }),
      h("td", { className: "isNumber", text: this.timeText(leg.rawRunS, hasHours) }),
      h("td", { className: "isNumber", text: this.timeText(leg.scheduledRunS, hasHours) }),
      h("td", { className: "isNumber", text: halfEven(leg.maxSpeedKmh) }),
    ])));
    this.root.append(h("div", { className: "studioTableScroll isCompact" }, [h("table", { className: "studioTable studioLegs" }, [head, body])]));
    if (run.isLegRoundingRelaxed) this.root.append(h("p", { className: "kartoHint", text: t("timesRelaxed") }));
  }

  // Download the scenario matrix of a line as the COYPU CSV export
  private downloadCsv(line: NetworkLine): void {
    const blob = new Blob([matrixCsv(line)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = h("a", { attributes: { href: url, download: `scenario_matrix_${(line.lineNumber || line.lineId).replace(/[^A-Za-z0-9_-]+/g, "_")}.csv` } });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
