// Panel of the travel time tool: two stations picked on the map or typed, and the fastest connection between them
import type { Translator } from "../core/i18n/i18n.ts";
import type { CompiledNetwork, TimeMetric } from "../core/model/types.ts";
import { patternShort, tierName, vehicleName } from "../core/render/legendModel.ts";
import type { RouteResult } from "../core/stationRoute.ts";
import { compareNatural } from "../core/text.ts";
import { roundHalfEven } from "../core/travelTimes.ts";
import { h, withIcon } from "./dom.ts";
import type { ViewerIcons } from "./dom.ts";

let panelCount = 0;

export class RoutePanel {
  readonly root: HTMLDivElement;
  private readonly fromInput: HTMLInputElement;
  private readonly toInput: HTMLInputElement;
  private readonly stationList: HTMLDataListElement;
  private readonly result: HTMLDivElement;
  private translator: Translator;
  private network: CompiledNetwork | null = null;
  private labelsById = new Map<string, string>();
  private idsByLabel = new Map<string, string>();
  private readonly onPick: (fromId: string | null, toId: string | null) => void;
  private readonly onClose: () => void;

  // Build the panel; picks and closing are reported to the map
  constructor(translator: Translator, onPick: (fromId: string | null, toId: string | null) => void, onClose: () => void, icons?: ViewerIcons) {
    this.translator = translator;
    this.onPick = onPick;
    this.onClose = onClose;
    const t = translator.t;
    panelCount += 1;
    const listId = `kartoRouteStations${panelCount}`;
    this.stationList = h("datalist", { attributes: { id: listId } });
    this.fromInput = h("input", { className: "kartoRouteInput", attributes: { type: "text", list: listId, "data-route": "from", autocomplete: "off", placeholder: t("routeFrom"), "aria-label": t("routeFrom") } });
    this.toInput = h("input", { className: "kartoRouteInput", attributes: { type: "text", list: listId, "data-route": "to", autocomplete: "off", placeholder: t("routeTo"), "aria-label": t("routeTo") } });
    for (const input of [this.fromInput, this.toInput]) input.addEventListener("change", () => this.onPick(this.idOf(this.fromInput.value), this.idOf(this.toInput.value)));
    const swap = withIcon(h("button", { className: "kartoRouteSwap", text: "⇅", attributes: { type: "button", title: t("routeSwap"), "aria-label": t("routeSwap") }, onClick: () => this.onPick(this.idOf(this.toInput.value), this.idOf(this.fromInput.value)) }), icons?.swap);
    const close = withIcon(h("button", { className: "kartoRouteClose", text: "×", attributes: { type: "button", title: t("routeClose"), "aria-label": t("routeClose") }, onClick: () => this.onClose() }), icons?.close);
    this.result = h("div", { className: "kartoRouteResult", attributes: { "aria-live": "polite" } });
    this.root = h("div", { className: "kartoRoute", attributes: { role: "dialog", "aria-label": t("routeTool") } }, [
      h("div", { className: "kartoRouteHead" }, [h("span", { className: "kartoRouteTitle", text: t("routeTool") }), close]),
      h("div", { className: "kartoRouteFields" }, [h("div", { className: "kartoRouteInputs" }, [this.labelled("A", this.fromInput), this.labelled("B", this.toInput)]), swap]),
      this.stationList,
      this.result,
    ]);
    this.root.hidden = true;
    for (const eventName of ["pointerdown", "wheel", "dblclick", "keydown"]) this.root.addEventListener(eventName, (event) => event.stopPropagation());
  }

  // Input with the marker letter the map shows for its station
  private labelled(letter: string, input: HTMLInputElement): HTMLLabelElement {
    return h("label", { className: "kartoRouteField" }, [h("span", { className: "kartoRouteBadge", text: letter }), input]);
  }

  // Station names offered for typing, with the line numbers when a name occurs more than once
  setNetwork(network: CompiledNetwork | null): void {
    this.network = network;
    const stations = [...(network?.stations ?? [])].sort((left, right) => compareNatural(left.name, right.name));
    const counts = new Map<string, number>();
    for (const station of stations) counts.set(station.name, (counts.get(station.name) ?? 0) + 1);
    const lineNumbers = new Map((network?.lines ?? []).map((line) => [line.lineId, line.lineNumber || line.lineId]));
    this.labelsById = new Map(stations.map((station) => [station.stationId, (counts.get(station.name) ?? 0) > 1 ? `${station.name} (${station.lineIds.map((lineId) => lineNumbers.get(lineId) ?? lineId).join(", ")})` : station.name]));
    this.idsByLabel = new Map([...this.labelsById].map(([stationId, label]) => [label.toLocaleLowerCase(), stationId]));
    this.stationList.replaceChildren(...[...this.labelsById.values()].map((label) => h("option", { attributes: { value: label } })));
  }

  // Station id of a typed or listed name, null when it names no station
  private idOf(text: string): string | null {
    return this.idsByLabel.get(text.trim().toLocaleLowerCase()) ?? null;
  }

  // Show the picked stations and the connection between them
  show(fromId: string | null, toId: string | null, result: RouteResult | null, metric: TimeMetric): void {
    this.fromInput.value = fromId ? this.labelsById.get(fromId) ?? "" : this.fromInput.value && !this.idOf(this.fromInput.value) ? this.fromInput.value : "";
    this.toInput.value = toId ? this.labelsById.get(toId) ?? "" : this.toInput.value && !this.idOf(this.toInput.value) ? this.toInput.value : "";
    this.result.replaceChildren(...this.resultNodes(fromId, toId, result, metric));
  }

  // Hint, message or connection summary with its rides
  private resultNodes(fromId: string | null, toId: string | null, result: RouteResult | null, metric: TimeMetric): Node[] {
    const t = this.translator.t;
    const unknown = [this.fromInput, this.toInput].find((input) => input.value.trim() !== "" && !this.idOf(input.value));
    if (unknown) return [h("p", { className: "kartoRouteMessage", text: t("routeUnknown", { name: unknown.value.trim() }) })];
    if (!fromId || !toId || !result) return [h("p", { className: "kartoHint", text: t("routeHint") })];
    if (result.kind === "same") return [h("p", { className: "kartoRouteMessage", text: t("routeSame") })];
    if (result.kind === "noRoute") return [h("p", { className: "kartoRouteMessage", text: t("routeNoRoute") })];
    if (result.kind === "notServed") return [h("p", { className: "kartoRouteMessage", text: t("routeNotServed", { name: this.network?.stations.find((station) => station.stationId === result.stationId)?.name ?? result.stationId }) })];
    const route = result.route;
    const time = (seconds: number | null) => (seconds === null ? t("hoverNoData") : this.translator.formatTimeValue(seconds));
    const shownS = metric === "raw" ? route.rawS : route.scheduledS;
    const otherS = metric === "raw" ? route.scheduledS : route.rawS;
    const metricText = (value: TimeMetric) => `${t("hoverTime")} ${t(value === "raw" ? "metricRawShort" : "metricScheduledShort")}`;
    const changes = route.rides.length - 1;
    const row = (label: string, value: string) => h("div", { className: "kartoCardRow" }, [h("span", { className: "kartoCardKey", text: label }), h("span", { className: "kartoCardValue", text: value })]);
    const rows = [
      row(metricText(metric === "raw" ? "scheduled" : "raw"), time(otherS)),
      row(t("routeDistance"), `${this.translator.formatDecimal(route.lengthKm, 1)} ${t("unitKm")}`),
      ...(shownS !== null && shownS > 0 ? [row(t("hoverSpeed"), `${this.translator.formatInteger(route.lengthKm / (shownS / 3600))} ${t("unitKmh")}`)] : []),
      row(t("routeChanges"), String(changes)),
    ];
    const rides = h("ol", { className: "kartoRouteRides" }, route.rides.map((ride) => {
      const name = (stationId: string) => this.network?.stations.find((station) => station.stationId === stationId)?.name ?? stationId;
      const details = [time(metric === "raw" ? ride.rawS : ride.scheduledS), t("routeStops", { count: ride.stopCount }), ...(ride.maxSpeedKmh === null ? [] : [`max. ${this.translator.formatInteger(roundHalfEven(ride.maxSpeedKmh))} ${t("unitKmh")}`])];
      return h("li", {}, [
        h("span", { className: "kartoRouteLine", text: ride.line.lineNumber || ride.line.lineId }),
        h("span", { className: "kartoRouteRideText", text: `${name(ride.fromStationId)} → ${name(ride.toStationId)}` }),
        h("span", { className: "kartoRouteRideDetail", text: details.join(" · ") }),
        h("span", { className: "kartoRouteRideScenario", text: `${vehicleName(ride.scenario.vehicleKey, this.translator)} · ${patternShort(ride.scenario.pattern, this.translator)} · ${tierName(ride.scenario.tier, this.translator)}` }),
      ]);
    }));
    return [
      h("div", { className: "kartoRouteTotal" }, [h("span", { className: "kartoRouteTime", text: time(shownS) }), h("span", { className: "kartoRouteMetric", text: metricText(metric) })]),
      ...rows,
      rides,
      ...(changes > 0 ? [h("p", { className: "kartoHint", text: t("routeChangeNote") })] : []),
    ];
  }
}
