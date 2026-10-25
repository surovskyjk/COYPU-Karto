// Inspection cards for a hovered station, line or track segment
import type { Translator } from "../core/i18n/i18n.ts";
import type { CompiledNetwork, NetworkLine, NetworkStation, PatternKey } from "../core/model/types.ts";
import { patternKeys } from "../core/model/types.ts";
import { patternShort, tierName } from "../core/render/legendModel.ts";
import type { ResolvedLine } from "../core/scenarioResolver.ts";
import { commercialSpeedKmh, formatDuration, roundHalfEven } from "../core/travelTimes.ts";
import type { TimedSegment } from "../core/travelTimes.ts";
import { compareNatural } from "../core/text.ts";
import { h } from "./dom.ts";

// Key and value row of a card
function row(label: string, value: Node | string): HTMLDivElement {
  return h("div", { className: "kartoCardRow" }, [h("span", { className: "kartoCardKey", text: label }), typeof value === "string" ? h("span", { className: "kartoCardValue", text: value }) : value]);
}

// Badge of one stopping pattern, highlighted when the stop belongs to it
function patternBadge(pattern: PatternKey, isActive: boolean, translator: Translator): HTMLSpanElement {
  return h("span", { className: `kartoBadge${isActive ? " isActive" : ""}`, text: patternShort(pattern, translator) });
}

// Card describing a station: lines, municipality, population and Os, Sp, Ex membership per line
export function stationCard(station: NetworkStation, network: CompiledNetwork, translator: Translator): HTMLElement {
  const lines = network.lines.filter((line) => station.lineIds.includes(line.lineId)).sort((left, right) => compareNatural(left.lineNumber, right.lineNumber));
  const lineNumbers = [...new Set(lines.map((line) => line.lineNumber || line.lineId))];
  const card = h("div", { className: "kartoCard" }, [h("div", { className: "kartoCardTitle", text: station.name })]);
  card.append(row(lineNumbers.length > 1 ? translator.t("hoverLines") : translator.t("hoverLine"), lineNumbers.join(", ")));
  if (station.municipalityName) card.append(row(translator.t("hoverMunicipality"), station.municipalityName));
  if (station.population !== null) card.append(row(translator.t("hoverPopulation"), `${translator.formatInteger(station.population)} ${translator.t("hoverPopulationUnit")}`));
  for (const line of lines) {
    const stop = line.stops.find((candidate) => candidate.stationId === station.stationId);
    if (!stop) continue;
    const flags: Record<PatternKey, boolean> = { Os: stop.stopInOs, Sp: stop.stopInSp, Ex: stop.stopInEx };
    const badges = h("span", { className: "kartoBadges" }, patternKeys.map((pattern) => patternBadge(pattern, flags[pattern], translator)));
    card.append(row(`${translator.t("hoverStopClass")} ${line.lineNumber}`, badges));
  }
  return card;
}

// Card describing a whole line: number, name, category, traction, gauge, length and stop counts
export function lineCard(line: NetworkLine, translator: Translator): HTMLElement {
  const card = h("div", { className: "kartoCard" }, [h("div", { className: "kartoCardTitle", text: `${translator.t("hoverLine")} ${line.lineNumber || line.lineId}` })]);
  if (line.lineName) card.append(h("div", { className: "kartoCardSubtitle", text: line.lineName }));
  const categoryKey = line.category === "national" ? "categoryNational" : line.category === "regional" ? "categoryRegional" : "categoryUnspecified";
  card.append(row(translator.t("hoverCategory"), translator.t(categoryKey)));
  card.append(row(translator.t("hoverTraction"), translator.t(line.electrified ? "valueElectrified" : "valueNonElectrified")));
  card.append(row(translator.t("hoverGauge"), translator.t(line.narrowGauge ? "gaugeNarrow" : "gaugeStandard")));
  card.append(row(translator.t("hoverLength"), `${translator.formatDecimal(line.lengthKm, 1)} ${translator.t("unitKm")}`));
  const counts = [line.stops.filter((stop) => stop.stopInOs).length, line.stops.filter((stop) => stop.stopInSp).length, line.stops.filter((stop) => stop.stopInEx).length];
  card.append(row(translator.t("hoverStops"), counts.join(" / ")));
  return card;
}

// Name of the stop with the given id on a line
function stopName(line: NetworkLine, stopId: string): string {
  return line.stops.find((stop) => stop.stopId === stopId)?.stopName ?? stopId;
}

// Card describing a segment: line, section, length, both COYPU times in MM:SS, commercial and highest simulated speed and the scenario they come from
export function segmentCard(segment: TimedSegment, resolved: ResolvedLine | undefined, translator: Translator): HTMLElement {
  const line = resolved?.line;
  const card = h("div", { className: "kartoCard" });
  if (!line) return card;
  card.append(h("div", { className: "kartoCardTitle", text: `${translator.t("hoverLine")} ${line.lineNumber}` }), h("div", { className: "kartoCardSubtitle", text: line.lineName }));
  card.append(row(translator.t("hoverSection"), `${stopName(line, segment.fromStopId)} → ${stopName(line, segment.toStopId)}`));
  card.append(row(translator.t("hoverLength"), `${translator.formatDecimal(segment.lengthKm, 1)} ${translator.t("unitKm")}`));
  const timeText = (seconds: number | null) => (seconds === null ? translator.t("hoverNoData") : formatDuration(seconds));
  card.append(row(`${translator.t("hoverTime")} ${translator.t("metricScheduledShort")}`, timeText(segment.scheduledS)));
  card.append(row(`${translator.t("hoverTime")} ${translator.t("metricRawShort")}`, timeText(segment.rawS)));
  const speed = commercialSpeedKmh(segment, "scheduled");
  if (speed !== null) card.append(row(translator.t("hoverSpeed"), `${translator.formatInteger(speed)} ${translator.t("unitKmh")}`));
  card.append(row(translator.t("hoverMaxSpeed"), segment.maxSpeedKmh === null ? translator.t("hoverMaxSpeedMissing") : `${translator.formatInteger(roundHalfEven(segment.maxSpeedKmh))} ${translator.t("unitKmh")}`));
  const sourceText = translator.t(segment.source === "classical" ? "sourceClassicalShort" : "sourceMatrixShort");
  card.append(h("div", { className: "kartoCardFoot", text: `${segment.vehicleName} · ${patternShort(segment.pattern, translator)} · ${tierName(segment.tier, translator)} · ${sourceText}` }));
  return card;
}
