// Lines table of the studio: every data file with its dataset summary, file dates and the editable Karto line attributes
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import type { CompiledNetwork, FileReport, FileStatus, LineAttributes, LineCategory, NetworkLine, PatternKey, ScenarioSource, TierKey, VehicleKey } from "../core/model/types.ts";
import { categoryLabel, categoryRank, compareCategories } from "../core/lineCategories.ts";
import { vehicleName } from "../core/render/legendModel.ts";
import { assignmentForLine, fitAssignment, scenarioChoices } from "../core/scenarioResolver.ts";
import type { ScenarioState } from "../core/scenarioResolver.ts";
import { compareNatural } from "../core/text.ts";
import { h, selectBox } from "../viewer/dom.ts";

export interface LinesTableContext {
  translator: Translator;
  csvTranslator: Translator;
  dataFolder: string;
  files: FileReport[];
  warnings: string[];
  network: CompiledNetwork;
  scenario: ScenarioState;
  uncategorizedAs: LineCategory;
  onScenario: (scenario: ScenarioState) => void;
  onAttributes: (lineId: string, changes: Partial<LineAttributes>) => Promise<void>;
  onRescan: () => Promise<void>;
  onToast: (message: string) => void;
}

type SortKey = "number" | "name" | "category" | "electrified" | "narrowGauge" | "length" | "stops" | "tiers" | "scenarios" | "classical" | "status" | "vehicles" | "file" | "added" | "contentChanged" | "generated" | "evaluated" | "message";

interface Filters {
  text: string;
  category: string;
  traction: string;
  status: string;
}

const statusMessages: Record<FileStatus, MessageKey> = { ok: "statusOk", stale: "statusStale", missing: "statusMissing", noDataset: "statusNoDataset", invalid: "statusInvalid" };

// Sort value of a report for a column, numbers and booleans compare numerically, everything else naturally
function sortValue(file: FileReport, key: SortKey): string | number {
  switch (key) {
    case "number": return file.lineNumber || file.fileName;
    case "name": return file.lineName;
    case "category": return file.category ? `${categoryRank(file.category)}${file.category}` : "9";
    case "electrified": return file.electrified ? 1 : 0;
    case "narrowGauge": return file.narrowGauge ? 1 : 0;
    case "length": return file.lengthKm ?? -1;
    case "stops": return file.stopCounts.os;
    case "tiers": return file.tiers.join(",");
    case "scenarios": return file.okScenarioCount;
    case "classical": return file.classicalRunCount;
    case "status": return file.status;
    case "vehicles": return file.vehicleNames.join(",");
    case "file": return file.fileName;
    case "added": return file.addedAt;
    case "contentChanged": return file.contentChangedAt;
    case "generated": return file.generatedAt;
    case "evaluated": return file.travelTimesEvaluatedAt;
    default: return file.message;
  }
}

// Compare two reports by a column, ties fall back to the line number and the file name
export function compareReports(left: FileReport, right: FileReport, key: SortKey, isAscending: boolean): number {
  const leftValue = sortValue(left, key);
  const rightValue = sortValue(right, key);
  const primary = typeof leftValue === "number" && typeof rightValue === "number" ? leftValue - rightValue : compareNatural(String(leftValue), String(rightValue));
  const tie = compareNatural(left.lineNumber || left.fileName, right.lineNumber || right.fileName) || compareNatural(left.fileName, right.fileName);
  return (isAscending ? primary : -primary) || tie;
}

// Reports passing the text, category, electrification and status filters
export function filterReports(files: readonly FileReport[], filters: Filters): FileReport[] {
  const needle = filters.text.trim().toLocaleLowerCase("cs-CZ");
  return files.filter((file) => {
    if (needle && !`${file.lineNumber} ${file.lineName} ${file.fileName}`.toLocaleLowerCase("cs-CZ").includes(needle)) return false;
    if (filters.category && file.category !== filters.category) return false;
    if (filters.traction === "electrified" && !file.electrified) return false;
    if (filters.traction === "nonElectrified" && (file.electrified || file.status === "invalid" || file.status === "noDataset")) return false;
    if (filters.status && file.status !== filters.status) return false;
    return true;
  });
}

// Totals of the rows with a dataset: line count, kilometres, electrified and narrow gauge kilometres
export function reportTotals(files: readonly FileReport[]): { count: number; km: number; electrifiedKm: number; narrowKm: number } {
  const withData = files.filter((file) => file.lengthKm !== null);
  const sum = (items: readonly FileReport[]) => items.reduce((total, file) => total + (file.lengthKm ?? 0), 0);
  return { count: withData.length, km: sum(withData), electrifiedKm: sum(withData.filter((file) => file.electrified)), narrowKm: sum(withData.filter((file) => file.narrowGauge)) };
}

// Locale date and time of an ISO timestamp, the raw text when it does not parse
function formatDate(iso: string, locale: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale, { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// File size in kilobytes or megabytes
function formatSize(bytes: number, translator: Translator): string {
  if (bytes >= 1024 * 1024) return `${translator.formatDecimal(bytes / (1024 * 1024), 1)} MB`;
  return `${translator.formatInteger(Math.max(1, Math.round(bytes / 1024)))} ${translator.t("unitKb")}`;
}

// Summary of the classical simulation of a file: tier, stopping pattern, direction and vehicle count, empty without one
export function classicalText(file: FileReport, translator: Translator): string {
  if (!file.classicalScenario) return "";
  const [tier, pattern, direction] = file.classicalScenario.split("|");
  const t = translator.t;
  return t("linesClassicalSummary", { tier: t(`tier${tier}` as MessageKey).split(" ")[0] ?? "", pattern: pattern ?? "", direction: t(direction === "reverse" ? "directionReverseShort" : "directionForwardShort"), count: file.classicalRunCount });
}

// One CSV field quoted when it contains a separator, a quote or a line break
function csvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

// CSV text of reports for Czech Excel: UTF-8 with BOM, semicolons and decimal commas in Czech
export function reportsCsv(files: readonly FileReport[], translator: Translator): string {
  const t = translator.t;
  const decimal = (value: number | null, digits: number) => (value === null ? "" : translator.language === "cs" ? value.toFixed(digits).replace(".", ",") : value.toFixed(digits));
  const yesNo = (value: boolean, hasData: boolean) => (hasData ? t(value ? "valueYes" : "valueNo") : "");
  const header = [t("linesColNumber"), t("linesColName"), t("linesColCategory"), t("linesColElectrified"), t("linesColNarrowGauge"), t("linesColLength"), `${t("hoverStopClass")} Os`, `${t("hoverStopClass")} Sp`, `${t("hoverStopClass")} Ex`, t("linesColTiers"), t("linesColVehicles"), t("linesColScenarios"), t("linesColClassical"), t("dataStatus"), t("linesColFile"), t("linesColSizeBytes"), "COYPU", t("linesColCrs"), t("linesColAdded"), t("linesColContentChanged"), t("linesColModified"), t("linesColGenerated"), t("linesColEvaluated"), t("dataMessage")];
  const rows = files.map((file) => {
    const hasData = file.lengthKm !== null;
    return [
      file.lineNumber, file.lineName, file.category ? categoryLabel(file.category, translator) : "", yesNo(file.electrified, hasData), yesNo(file.narrowGauge, hasData), decimal(file.lengthKm, 3),
      hasData ? String(file.stopCounts.os) : "", hasData ? String(file.stopCounts.sp) : "", hasData ? String(file.stopCounts.ex) : "", file.tiers.join(", "), file.vehicleNames.join(", "),
      hasData ? `${file.okScenarioCount}/${file.scenarioCount}` : "", classicalText(file, translator), t(statusMessages[file.status]), file.fileName, String(file.fileSizeBytes), file.coypuVersion, file.sourceCrs,
      file.addedAt, file.contentChangedAt, file.modifiedAt, file.generatedAt, file.travelTimesEvaluatedAt, file.message,
    ];
  });
  return `﻿${[header, ...rows].map((row) => row.map(csvField).join(";")).join("\r\n")}\r\n`;
}

export class LinesTable {
  readonly root = h("div", { className: "studioData" });
  private context: LinesTableContext;
  private sortKey: SortKey = "number";
  private isAscending = true;
  private readonly filters: Filters = { text: "", category: "", traction: "", status: "" };
  private readonly folderLine = h("div", { className: "studioStatus" });
  private readonly tableHost = h("div", { className: "studioTableScroll" });
  private readonly footer = h("div", { className: "studioTableFooter", attributes: { "aria-live": "polite" } });
  private readonly warningsHost = h("div");

  constructor(context: LinesTableContext) {
    this.context = context;
    this.buildChrome();
    this.renderRows();
  }

  // Replace the data and redraw the rows, keeping filters and sorting
  update(context: LinesTableContext): void {
    this.context = context;
    this.renderRows();
  }

  // Title, toolbar with filters, rescan and CSV export, the scroll area and the footer
  private buildChrome(): void {
    const t = this.context.translator.t;
    const textFilter = h("input", { className: "studioInput", attributes: { type: "search", placeholder: t("linesFilterText"), "aria-label": t("linesFilterText") } });
    textFilter.addEventListener("input", () => {
      this.filters.text = textFilter.value;
      this.renderRows();
    });
    const filterSelect = (label: MessageKey, key: keyof Filters, options: Array<[string, string]>) => {
      const select = selectBox([["", t("linesFilterAll")], ...options], "", (value) => {
        this.filters[key] = value;
        this.renderRows();
      });
      select.setAttribute("aria-label", t(label));
      return h("label", { className: "studioToolbarField" }, [h("span", { text: t(label) }), select]);
    };
    const toolbar = h("div", { className: "studioToolbar" }, [
      h("div", { className: "studioToolbarSearch" }, [textFilter]),
      filterSelect("linesFilterCategory", "category", [...new Set(this.context.files.flatMap((file) => (file.category ? [file.category] : [])))].sort(compareCategories).map((category): [string, string] => [category, categoryLabel(category, this.context.translator)])),
      filterSelect("linesFilterTraction", "traction", [["electrified", t("linesFilterElectrified")], ["nonElectrified", t("linesFilterNonElectrified")]]),
      filterSelect("linesFilterStatus", "status", (Object.keys(statusMessages) as FileStatus[]).map((status): [string, string] => [status, t(statusMessages[status])])),
      h("button", { className: "studioButton isSecondary", text: t("dataRescan"), attributes: { type: "button" }, onClick: () => void this.context.onRescan() }),
      h("button", { className: "studioButton isSecondary", text: t("linesExportCsv"), attributes: { type: "button", "data-action": "exportCsv" }, onClick: () => this.downloadCsv() }),
    ]);
    this.root.append(h("div", { className: "studioH2", text: t("tabLines") }), this.folderLine, toolbar, h("p", { className: "kartoHint", text: t("linesAttributesHint") }), this.tableHost, this.footer, this.warningsHost);
  }

  // Rows after filtering and sorting
  private visibleReports(): FileReport[] {
    return filterReports(this.context.files, this.filters).sort((left, right) => compareReports(left, right, this.sortKey, this.isAscending));
  }

  // Sortable header cell with the current direction announced to assistive technology
  private headerCell(title: string, key: SortKey | null, className = ""): HTMLTableCellElement {
    if (!key) return h("th", { className: `${className} isPlain`.trim(), text: title, attributes: { scope: "col" } });
    const isActive = this.sortKey === key;
    const button = h("button", { className: "studioSortButton", text: `${title}${isActive ? (this.isAscending ? " ↑" : " ↓") : ""}`, attributes: { type: "button", "data-sort": key } });
    button.addEventListener("click", () => {
      if (this.sortKey === key) this.isAscending = !this.isAscending;
      else {
        this.sortKey = key;
        this.isAscending = true;
      }
      this.renderRows();
    });
    return h("th", { className, attributes: { scope: "col", "aria-sort": isActive ? (this.isAscending ? "ascending" : "descending") : "none" } }, [button]);
  }

  // Checkbox bound to one Karto line attribute, saved immediately and reverted when saving fails
  private attributeCheckbox(file: FileReport, attribute: keyof LineAttributes, ariaKey: MessageKey): HTMLInputElement {
    const lineLabel = file.lineNumber || file.fileName;
    const input = h("input", { attributes: { type: "checkbox", "aria-label": this.context.translator.t(ariaKey, { line: lineLabel }), "data-attribute": attribute, "data-line": file.lineId } });
    input.checked = file[attribute];
    input.addEventListener("change", () => {
      const value = input.checked;
      input.disabled = true;
      this.context.onAttributes(file.lineId, { [attribute]: value }).then(() => {
        this.context.onToast(this.context.translator.t("linesSaved", { line: lineLabel }));
      }).catch((error: Error) => {
        input.checked = !value;
        this.context.onToast(this.context.translator.t("linesSaveFailed", { message: error.message }));
      }).finally(() => {
        input.disabled = false;
      });
    });
    return input;
  }

  // Per-line scenario override select: the vehicles and stopping patterns this line has results for, with the tier the line has nearest to the current one, or the classical simulation of a vehicle
  private overrideSelect(line: NetworkLine): HTMLSelectElement {
    const translator = this.context.translator;
    const t = translator.t;
    const scenario = this.context.scenario;
    const base = assignmentForLine({ ...scenario, lineOverrides: {} }, line, this.context.uncategorizedAs);
    const tierShort = (tier: TierKey) => t(`tier${tier}` as MessageKey).split(" ")[0] ?? tier;
    const options: Array<[string, string]> = [["", t("dataOverrideNone")]];
    for (const vehicle of scenarioChoices([line], base, "matrix").vehicles.filter((choice) => choice.lineCount > 0)) {
      for (const pattern of scenarioChoices([line], { ...base, vehicleClass: vehicle.key }, "matrix").patterns.filter((choice) => choice.lineCount > 0)) {
        const fitted = fitAssignment([line], { ...base, vehicleClass: vehicle.key, pattern: pattern.key }, "matrix");
        options.push([JSON.stringify(["matrix", vehicle.key, pattern.key, fitted.tier]), [vehicleName(vehicle.key, translator), pattern.key, ...(fitted.tier === base.tier ? [] : [tierShort(fitted.tier)])].join(" · ")]);
      }
    }
    for (const vehicle of scenarioChoices([line], base, "classical").vehicles.filter((choice) => choice.lineCount > 0)) options.push([JSON.stringify(["classical", vehicle.key]), `${vehicleName(vehicle.key, translator)} · ${t("sourceClassicalShort")}`]);
    const current = scenario.lineOverrides[line.lineId];
    const currentValue = !current ? "" : current.source === "classical" ? JSON.stringify(["classical", current.vehicleClass]) : JSON.stringify(["matrix", current.vehicleClass, current.pattern, current.tier]);
    if (current && !options.some(([value]) => value === currentValue)) options.push([currentValue, [vehicleName(current.vehicleClass, translator), current.source === "classical" ? t("sourceClassicalShort") : current.pattern, ...(current.source === "classical" ? [] : [tierShort(current.tier)])].join(" · ")]);
    const select = selectBox(options, currentValue, (value) => {
      const overrides = { ...this.context.scenario.lineOverrides };
      if (value) {
        const [source, vehicleClass, pattern, tier] = JSON.parse(value) as [ScenarioSource, VehicleKey, PatternKey | undefined, TierKey | undefined];
        overrides[line.lineId] = { vehicleClass, pattern: pattern ?? base.pattern, tier: tier ?? base.tier, source };
      } else {
        delete overrides[line.lineId];
      }
      this.context.onScenario({ ...this.context.scenario, lineOverrides: overrides });
    });
    select.setAttribute("aria-label", `${t("dataOverride")} ${line.lineNumber}`);
    return select;
  }

  // Rebuild the table body, footer and warnings from the current data, filters and sorting
  private renderRows(): void {
    const { translator, network, scenario } = this.context;
    const t = translator.t;
    const locale = translator.locale;
    this.folderLine.textContent = `${t("dataFolder")}: ${this.context.dataFolder}`;
    this.tableHost.innerHTML = "";
    this.warningsHost.innerHTML = "";
    if (this.context.files.length === 0) {
      this.tableHost.append(h("p", { text: t("dataEmpty") }));
      this.footer.textContent = "";
      return;
    }
    const linesByFile = new Map(network.lines.map((line) => [line.sourceFile, line]));
    const reports = this.visibleReports();
    const head = h("thead", {}, [h("tr", {}, [
      this.headerCell(t("dataVisible"), null, "isStickyFirst"),
      this.headerCell(t("linesColNumber"), "number", "isStickySecond"),
      this.headerCell(t("linesColName"), "name"),
      this.headerCell(t("linesColCategory"), "category"),
      this.headerCell(t("linesColElectrified"), "electrified", "isCenter"),
      this.headerCell(t("linesColNarrowGauge"), "narrowGauge", "isCenter"),
      this.headerCell(t("linesColLength"), "length", "isNumber"),
      this.headerCell(t("linesColStops"), "stops", "isNumber"),
      this.headerCell(t("linesColTiers"), "tiers"),
      this.headerCell(t("linesColVehicles"), "vehicles"),
      this.headerCell(t("linesColScenarios"), "scenarios", "isNumber"),
      this.headerCell(t("linesColClassical"), "classical"),
      this.headerCell(t("dataStatus"), "status"),
      this.headerCell(t("dataOverride"), null),
      this.headerCell(t("linesColFile"), "file"),
      this.headerCell(t("linesColAdded"), "added"),
      this.headerCell(t("linesColContentChanged"), "contentChanged"),
      this.headerCell(t("linesColGenerated"), "generated"),
      this.headerCell(t("linesColEvaluated"), "evaluated"),
      this.headerCell(t("dataMessage"), "message"),
    ])]);
    const body = h("tbody");
    for (const file of reports) {
      const line = linesByFile.get(file.fileName);
      const stateClass = `is${file.status.charAt(0).toUpperCase()}${file.status.slice(1)}`;
      const visibleCell = h("td", { className: "isStickyFirst isCenter" });
      const overrideCell = h("td");
      const electrifiedCell = h("td", { className: "isCenter" });
      const narrowCell = h("td", { className: "isCenter" });
      if (line) {
        const visibleInput = h("input", { attributes: { type: "checkbox", "aria-label": t("linesAriaVisible", { line: line.lineNumber || line.lineId }) } });
        visibleInput.checked = !scenario.hiddenLineIds.includes(line.lineId);
        visibleInput.addEventListener("change", () => {
          const hidden = this.context.scenario.hiddenLineIds.filter((lineId) => lineId !== line.lineId);
          this.context.onScenario({ ...this.context.scenario, hiddenLineIds: visibleInput.checked ? hidden : [...hidden, line.lineId] });
        });
        visibleCell.append(visibleInput);
        overrideCell.append(this.overrideSelect(line));
        electrifiedCell.append(this.attributeCheckbox(file, "electrified", "linesAriaElectrified"));
        narrowCell.append(this.attributeCheckbox(file, "narrowGauge", "linesAriaNarrowGauge"));
      }
      const hasData = file.lengthKm !== null;
      const fileCell = h("td", { attributes: { title: [file.projectTitle, file.sourceCrs ? `${t("linesColCrs")}: ${file.sourceCrs}` : "", `${t("linesColModified")}: ${formatDate(file.modifiedAt, locale)}`].filter(Boolean).join("\n") } }, [
        h("div", { className: "studioFileName", text: file.fileName }),
        h("div", { className: "studioFileMeta", text: [formatSize(file.fileSizeBytes, translator), file.coypuVersion ? `COYPU ${file.coypuVersion}` : ""].filter(Boolean).join(" · ") }),
      ]);
      const dateCell = (iso: string) => h("td", { className: "isDate", text: formatDate(iso, locale), attributes: iso ? { title: iso } : {} });
      body.append(h("tr", { attributes: { "data-line": file.lineId } }, [
        visibleCell,
        h("td", { className: "isStickySecond isStrong", text: file.lineNumber }),
        h("td", { text: file.lineName }),
        h("td", { text: file.category ? categoryLabel(file.category, translator) : "" }),
        electrifiedCell,
        narrowCell,
        h("td", { className: "isNumber", text: hasData ? translator.formatDecimal(file.lengthKm as number, 1) : "" }),
        h("td", { className: "isNumber", text: hasData ? `${file.stopCounts.os} / ${file.stopCounts.sp} / ${file.stopCounts.ex}` : "" }),
        h("td", { text: file.tiers.map((tier) => t(`tier${tier}` as MessageKey).split(" ")[0]).join(", ") }),
        h("td", { className: "isWrap", text: file.vehicleNames.join(", ") }),
        h("td", { className: "isNumber", text: hasData ? `${file.okScenarioCount} / ${file.scenarioCount}` : "", attributes: file.isPrecise ? { title: t("linesPreciseTimes") } : {} }),
        h("td", { text: classicalText(file, translator) }),
        h("td", {}, [h("span", { className: `studioState ${stateClass}`, text: t(statusMessages[file.status]), attributes: file.travelTimesStatus ? { title: file.travelTimesStatus } : {} })]),
        overrideCell,
        fileCell,
        dateCell(file.addedAt),
        dateCell(file.contentChangedAt),
        dateCell(file.generatedAt),
        dateCell(file.travelTimesEvaluatedAt),
        h("td", { className: "isMessage", text: file.message }),
      ]));
    }
    if (reports.length === 0) body.append(h("tr", {}, [h("td", { text: t("linesNoRows"), attributes: { colspan: "20" } })]));
    this.tableHost.append(h("table", { className: "studioTable isLines" }, [head, body]));
    const totals = reportTotals(reports);
    const percent = totals.km > 0 ? (totals.electrifiedKm / totals.km) * 100 : 0;
    this.footer.textContent = t("linesFooter", { count: totals.count, km: translator.formatDecimal(totals.km, 1), electrifiedKm: translator.formatDecimal(totals.electrifiedKm, 1), percent: translator.formatDecimal(percent, 0), narrowKm: translator.formatDecimal(totals.narrowKm, 1) });
    if (this.context.warnings.length > 0) this.warningsHost.append(h("div", { className: "studioWarnings" }, [h("strong", { text: t("dataWarnings") }), ...this.context.warnings.flatMap((warning) => [h("br"), warning])]));
  }

  // Download the visible rows as a CSV file built in the browser
  private downloadCsv(): void {
    const blob = new Blob([reportsCsv(this.visibleReports(), this.context.csvTranslator)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const link = h("a", { attributes: { href: url, download: `coypuKartoLines-${stamp}.csv` } });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
