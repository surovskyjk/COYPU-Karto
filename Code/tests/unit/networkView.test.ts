// Network view tests: timetable map symbology, line numbers, capitals, legend, codec flags and print insets
import { describe, expect, it } from "vitest";
import { decodeNetwork, encodeNetwork } from "../../src/core/codec/networkCodec.ts";
import { createTranslator } from "../../src/core/i18n/i18n.ts";
import { boxesOverlap } from "../../src/core/labels/collisionGrid.ts";
import { layoutLabels } from "../../src/core/labels/layout.ts";
import { EstimatedTextMeasurer } from "../../src/core/labels/textMeasure.ts";
import type { CompiledNetwork } from "../../src/core/model/types.ts";
import { composePrintPage } from "../../src/core/print/printComposer.ts";
import { defaultInsets, resolveInsetBbox } from "../../src/core/print/printJob.ts";
import type { PrintJob } from "../../src/core/print/printJob.ts";
import { buildLegend } from "../../src/core/render/legendModel.ts";
import { buildScene } from "../../src/core/render/scene.ts";
import type { DisplayState } from "../../src/core/render/scene.ts";
import { networkPalette } from "../../src/core/render/styles.ts";
import { tracksSvg } from "../../src/core/render/svgPainter.ts";
import { fitView } from "../../src/core/render/view.ts";
import { defaultScenarioState } from "../../src/core/scenarioResolver.ts";
import { projectedBasemap } from "../../src/host/basemapService.ts";
import { compileSources, loadSyntheticSources } from "./helpers.ts";

const plain = compileSources(await loadSyntheticSources());
const flagged: CompiledNetwork = { ...plain, lines: plain.lines.map((line) => ({ ...line, electrified: line.category === "national", narrowGauge: line.lineNumber === "241" })) };
const layers = { border: true, regions: true, districts: true, municipalities: false, rivers: true, highways: true };
const networkDisplay: DisplayState = { colorMode: "classic", layers, locale: "cs-CZ", uncategorizedAs: "regional", viewMode: "network", showTimesInNetwork: false };
const translator = createTranslator("cs");
const measurer = new EstimatedTextMeasurer();

describe("network scene", () => {
  const scene = buildScene(flagged, null, defaultScenarioState, networkDisplay, 1);
  const bases = scene.tracks.filter((track) => track.segment === null);

  it("draws every visible line in SŽ blue with ticks only on electrified and dashes only on narrow gauge lines", () => {
    expect(bases).toHaveLength(flagged.lines.length);
    for (const track of bases) {
      const line = flagged.lines.find((candidate) => candidate.lineId === track.lineId);
      expect(track.color).toBe(networkPalette.track);
      expect(track.decoration === "ticks").toBe(line?.electrified);
      expect(track.isDashed).toBe(line?.narrowGauge);
    }
    const mainWidth = bases.find((track) => track.category === "national")?.width ?? 0;
    const secondaryWidth = bases.find((track) => track.category !== "national" && !track.isDashed)?.width ?? 0;
    expect(mainWidth).toBeGreaterThan(secondaryWidth);
  });

  it("has no travel time labels unless times are shown, then with hidden hit-only segments", () => {
    expect(scene.timeLabels).toHaveLength(0);
    const withTimes = buildScene(flagged, null, defaultScenarioState, { ...networkDisplay, showTimesInNetwork: true }, 1);
    expect(withTimes.timeLabels.length).toBeGreaterThan(0);
    expect(withTimes.tracks.filter((track) => track.segment !== null).every((track) => track.isHidden)).toBe(true);
  });

  it("requests line numbers and writes each regional capital once in capitals", () => {
    expect(scene.lineNumberLabels.map((label) => label.text)).toContain("010");
    const capitals = scene.stations.filter((symbol) => symbol.isCapital);
    expect(capitals.map((symbol) => symbol.label)).toContain("PRAHA");
    expect(new Set(capitals.map((symbol) => symbol.label)).size).toBe(capitals.length);
    expect(capitals.every((symbol) => symbol.styleKey === "netHub3")).toBe(true);
  });

  it("colours lines by electrification in the travel time view", () => {
    const travelScene = buildScene(flagged, null, defaultScenarioState, { ...networkDisplay, viewMode: "travelTimes", colorMode: "electrification" }, 1);
    const colors = new Set(travelScene.tracks.filter((track) => track.segment === null && !track.isDashed).map((track) => track.color));
    expect(colors.size).toBe(2);
  });
});

describe("network layout and painting", () => {
  it("places orange line numbers without overlaps and repeats them when zoomed in", () => {
    const fitted = fitView(flagged.bbox, 1400, 900, 30);
    const counts: number[] = [];
    for (const zoom of [1, 3]) {
      const view = { ...fitted, metresPerUnit: fitted.metresPerUnit / zoom };
      const scene = buildScene(flagged, null, defaultScenarioState, networkDisplay, zoom === 1 ? 1 : 2);
      const layout = layoutLabels(scene, view, measurer, { frame: { x0: 0, y0: 0, x1: 1400, y1: 900 }, furniture: [], previous: null, allowLeaders: false, repairPasses: 2, directionMode: "forward" });
      const numbers = layout.texts.filter((text) => text.kind === "lineNumber");
      counts.push(numbers.filter((text) => text.text === "010").length);
      expect(numbers.length).toBeGreaterThan(10);
      expect(numbers.every((text) => text.lineId !== null && text.arrow === null)).toBe(true);
      layout.texts.forEach((text, first) => {
        for (const other of layout.texts.slice(first + 1)) expect(boxesOverlap(text.box, other.box)).toBe(false);
      });
      if (zoom === 1) expect(tracksSvg(layout, scene)).toContain("stroke-dasharray=\"1.2 5\"");
    }
    expect(counts[1]).toBeGreaterThan(counts[0] as number);
  });
});

describe("network legend", () => {
  it("lists only the symbols present in the scene", () => {
    const scene = buildScene(flagged, null, defaultScenarioState, networkDisplay, 1);
    const labels = buildLegend(flagged, scene, defaultScenarioState, networkDisplay, translator).flatMap((section) => section.items.map((item) => item.label));
    expect(labels).toEqual(expect.arrayContaining(["Hlavní trať", "Vedlejší trať", "Elektrizovaná trať", "Úzkorozchodná trať", "Číslo trati"]));
    expect(labels.some((label) => label.startsWith("jízdní doba"))).toBe(false);
    const plainScene = buildScene(plain, null, defaultScenarioState, networkDisplay, 1);
    const plainLabels = buildLegend(plain, plainScene, defaultScenarioState, networkDisplay, translator).flatMap((section) => section.items.map((item) => item.label));
    expect(plainLabels).not.toContain("Elektrizovaná trať");
    expect(plainLabels).not.toContain("Úzkorozchodná trať");
  });
});

describe("codec flags", () => {
  it("round trips electrification and gauge and defaults older payloads to false", () => {
    const decoded = decodeNetwork(encodeNetwork(flagged, true));
    expect(decoded.lines.map((line) => [line.lineId, line.electrified, line.narrowGauge])).toEqual(flagged.lines.map((line) => [line.lineId, line.electrified, line.narrowGauge]));
    const encoded = encodeNetwork(flagged, true);
    const legacy = { ...encoded, lines: encoded.lines.map((line) => line.slice(0, 15)) } as typeof encoded;
    expect(decodeNetwork(legacy).lines.every((line) => !line.electrified && !line.narrowGauge)).toBe(true);
  });
});

describe("print insets", () => {
  const job: PrintJob = {
    paper: "A3", orientation: "landscape", customWidthMm: 500, customHeightMm: 350, marginMm: 10, crsCode: "EPSG:5514", extent: null, scaleMode: "fit", fixedScaleDenominator: 1000000, snapToNiceScale: true, lod: 0,
    scenario: defaultScenarioState, display: networkDisplay, language: "cs", title: "", subtitle: "", author: "", createdDate: "2026-10-22", legendCorner: "bottomLeft", pngDpi: 300, insets: defaultInsets(true),
  };

  it("resolves insets from municipality names and skips unknown ones", () => {
    expect(resolveInsetBbox({ key: "x", title: "X", anchorMunicipalities: ["Neexistující Obec"], bbox: null, corner: "topLeft", size: "S", enabled: true }, flagged)).toBeNull();
    const praha = resolveInsetBbox(defaultInsets(true)[0] as never, flagged);
    const station = flagged.stations.find((candidate) => candidate.municipalityName === "Praha");
    expect(praha && station && station.x > praha.minX && station.x < praha.maxX && station.y > praha.minY && station.y < praha.maxY).toBe(true);
  });

  it("composes the SŽ style page with titled insets", () => {
    const insets = [...defaultInsets(true), { key: "custom1", title: "Nikde", anchorMunicipalities: ["Neexistující Obec"], bbox: null, corner: "topLeft" as const, size: "S" as const, enabled: true }];
    const result = composePrintPage({ network: flagged, basemap: projectedBasemap("EPSG:5514"), job: { ...job, insets }, translator, measurer, lodThresholds: { lod1MinScaleDenominator: 1000000, lod3MaxScaleDenominator: 350000 }, kartoVersion: "test" });
    expect(result.insetTitles).toEqual(["Praha", "Ostravsko", "Brno"]);
    expect(result.skippedInsets).toEqual(["Nikde"]);
    expect(result.svg).toContain("Železniční síť Česka");
    expect(result.svg).toContain("Stav dat k");
    expect(result.svg).toContain("kartoInsetClip2");
    expect(result.svg).toContain(networkPalette.insetTitle);
    const disabled = composePrintPage({ network: flagged, basemap: null, job: { ...job, insets: defaultInsets(false) }, translator, measurer, lodThresholds: { lod1MinScaleDenominator: 1000000, lod3MaxScaleDenominator: 350000 }, kartoVersion: "test" });
    expect(disabled.insetTitles).toEqual([]);
    expect(disabled.svg).not.toContain("kartoInsetClip");
  });
});
