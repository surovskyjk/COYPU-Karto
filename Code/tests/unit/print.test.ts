// Print tests: paper geometry, nice scales, scale bar, view fitting, page composition, search and LOD rules
import { describe, expect, it } from "vitest";
import { createTranslator } from "../../src/core/i18n/i18n.ts";
import { EstimatedTextMeasurer } from "../../src/core/labels/textMeasure.ts";
import { composePrintPage } from "../../src/core/print/printComposer.ts";
import { pageGeometry, paperSize, printView, scaleBarSpec, snapScale } from "../../src/core/print/printJob.ts";
import type { PrintJob } from "../../src/core/print/printJob.ts";
import { lodForScale, trueScaleDenominator } from "../../src/core/render/view.ts";
import { defaultScenarioState } from "../../src/core/scenarioResolver.ts";
import { buildSearchIndex, searchEntries } from "../../src/core/search.ts";
import { projectedBasemap } from "../../src/host/basemapService.ts";
import { compileSources, loadFixtureSource, loadSyntheticSources } from "./helpers.ts";

const network = compileSources([...(await loadSyntheticSources()), await loadFixtureSource()]);
const lodThresholds = { lod1MinScaleDenominator: 1000000, lod3MaxScaleDenominator: 350000 };

const job: PrintJob = {
  paper: "A3", orientation: "landscape", customWidthMm: 500, customHeightMm: 350, marginMm: 10, crsCode: "EPSG:5514", extent: null, scaleMode: "fit", fixedScaleDenominator: 1000000, snapToNiceScale: true, lod: 0,
  scenario: { ...defaultScenarioState, mode: "composite" }, display: { colorMode: "category", layers: { border: true, regions: true, districts: true, municipalities: false, rivers: true, highways: true }, locale: "cs-CZ", uncategorizedAs: "regional" },
  language: "cs", title: "", subtitle: "", author: "Testovací autor", createdDate: "2026-10-20", legendCorner: "bottomLeft", pngDpi: 300,
};

describe("print geometry", () => {
  it("applies the orientation to ISO paper sizes", () => {
    expect(paperSize(job)).toEqual([420, 297]);
    expect(paperSize({ ...job, orientation: "portrait" })).toEqual([297, 420]);
    expect(paperSize({ ...job, paper: "custom", customWidthMm: 600, customHeightMm: 400 })).toEqual([600, 400]);
  });

  it("snaps to the next nice scale so the extent still fits", () => {
    expect(snapScale(1180000)).toBe(1250000);
    expect(snapScale(250000)).toBe(250000);
    expect(snapScale(7200000)).toBe(8000000);
  });

  it("fits the extent at a snapped true scale", () => {
    const geometry = pageGeometry(job);
    const { view, trueScale } = printView(job, geometry, network.bbox, network.crs.grid);
    expect(trueScale).toBe(1250000);
    expect(Math.round(trueScaleDenominator(view, network.crs.grid))).toBe(1250000);
    expect((network.bbox.maxX - network.bbox.minX) / view.metresPerUnit).toBeLessThanOrEqual(view.width);
  });

  it("chooses round scale bar lengths", () => {
    const spec = scaleBarSpec(1250000, 150);
    expect([10000, 20000, 40000, 50000]).toContain(spec.lengthM);
    expect(spec.widthPx).toBeLessThanOrEqual(150);
  });
});

describe("composePrintPage", () => {
  it("composes a vector page with every required map frame element", () => {
    const result = composePrintPage({ network, basemap: projectedBasemap("EPSG:5514"), job, translator: createTranslator("cs"), measurer: new EstimatedTextMeasurer(), lodThresholds, kartoVersion: "test" });
    expect(result.svg.startsWith("<svg")).toBe(true);
    expect(result.svg).toContain("width=\"420mm\"");
    expect(result.svg).toContain("Jízdní doby na železniční síti Česka");
    expect(result.svg).toContain("Celostátní: Expres 230/Sp");
    expect(result.svg).toContain("LEGENDA");
    expect(result.svg).toContain("Měřítko 1 : 1");
    expect(result.svg).toContain("Testovací autor");
    expect(result.svg).toContain("EPSG:5514");
    expect(result.svg).toContain("OpenStreetMap");
    expect(result.svg).toContain("clip-path=\"url(#kartoMapClip)\"");
    expect(result.lod).toBe(1);
  });
});

describe("search and LOD", () => {
  it("finds lines without leading zeros, stations and municipalities ignoring diacritics", () => {
    const index = buildSearchIndex(network);
    expect(searchEntries(index, "92")[0]?.label).toBe("092");
    expect(searchEntries(index, "ceske budejovice")[0]?.label).toBe("České Budějovice");
    expect(searchEntries(index, "kostelec").some((entry) => entry.kind === "municipality")).toBe(true);
  });

  it("selects the level of detail from the scale denominator", () => {
    expect(lodForScale(2000000, lodThresholds)).toBe(1);
    expect(lodForScale(600000, lodThresholds)).toBe(2);
    expect(lodForScale(200000, lodThresholds)).toBe(3);
  });
});
