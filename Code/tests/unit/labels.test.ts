// Label placement tests: no overlaps, everything inside the frame, deterministic results and a time budget
import { describe, expect, it } from "vitest";
import { boxInside, boxesOverlap } from "../../src/core/labels/collisionGrid.ts";
import { layoutLabels } from "../../src/core/labels/layout.ts";
import type { LabelLayout } from "../../src/core/labels/layout.ts";
import { EstimatedTextMeasurer } from "../../src/core/labels/textMeasure.ts";
import { buildScene } from "../../src/core/render/scene.ts";
import { fitView, lodForScale, scaleDenominator } from "../../src/core/render/view.ts";
import type { ViewState } from "../../src/core/render/view.ts";
import { defaultScenarioState } from "../../src/core/scenarioResolver.ts";
import { compileSources, loadSyntheticSources } from "./helpers.ts";

const network = compileSources(await loadSyntheticSources());
const display = { colorMode: "classic" as const, layers: { border: true, regions: true, districts: true, municipalities: false, rivers: true, highways: true }, locale: "cs-CZ", uncategorizedAs: "regional" as const };
const measurer = new EstimatedTextMeasurer();

// Layout of the synthetic network in a view zoomed by a factor around a world point
function layoutAt(zoom: number, centerX?: number, centerY?: number, furniture = [] as Array<{ x0: number; y0: number; x1: number; y1: number }>): { layout: LabelLayout; view: ViewState; lod: number } {
  const fitted = fitView(network.bbox, 1400, 900, 30);
  const view = { ...fitted, metresPerUnit: fitted.metresPerUnit / zoom, centerX: centerX ?? fitted.centerX, centerY: centerY ?? fitted.centerY };
  const lod = lodForScale(scaleDenominator(view));
  const scene = buildScene(network, null, { ...defaultScenarioState, direction: "both" }, display, lod);
  const layout = layoutLabels(scene, view, measurer, { frame: { x0: 0, y0: 0, x1: 1400, y1: 900 }, furniture, previous: null, allowLeaders: true, repairPasses: 2, directionMode: "both" });
  return { layout, view, lod };
}

describe("layoutLabels", () => {
  for (const [zoom, expectedLod] of [[1, 1], [2.5, 2], [8, 3]] as const) {
    it(`places labels without overlaps inside the frame at LOD ${expectedLod}`, () => {
      const praha = network.stations.find((station) => station.name === "Praha hl. n.");
      const { layout, lod } = layoutAt(zoom, zoom > 1 ? praha?.x : undefined, zoom > 1 ? praha?.y : undefined);
      expect(lod).toBe(expectedLod);
      expect(layout.texts.length).toBeGreaterThan(5);
      const frame = { x0: 0, y0: 0, x1: 1400, y1: 900 };
      for (let first = 0; first < layout.texts.length; first += 1) {
        const text = layout.texts[first];
        if (!text) continue;
        expect(boxInside(text.box, frame)).toBe(true);
        for (let second = first + 1; second < layout.texts.length; second += 1) {
          const other = layout.texts[second];
          if (other) expect(boxesOverlap(text.box, other.box)).toBe(false);
        }
      }
    });
  }

  it("keeps labels away from furniture boxes", () => {
    const furniture = [{ x0: 0, y0: 600, x1: 400, y1: 900 }];
    const { layout } = layoutAt(1, undefined, undefined, furniture);
    for (const text of layout.texts) expect(boxesOverlap(text.box, furniture[0] as never)).toBe(false);
  });

  it("is deterministic", () => {
    const first = layoutAt(2.5).layout;
    const second = layoutAt(2.5).layout;
    expect(JSON.stringify(second.texts)).toBe(JSON.stringify(first.texts));
  });

  it("draws direction arrows on travel time labels and places most of them", () => {
    const { layout } = layoutAt(1);
    const times = layout.texts.filter((text) => text.kind === "time");
    expect(times.length).toBeGreaterThan(10);
    expect(times.every((text) => text.arrow !== null)).toBe(true);
    expect(layout.droppedTimeCount).toBeLessThan(times.length);
  });

  it("stays within an interactive time budget", () => {
    const started = performance.now();
    layoutAt(2.5);
    expect(performance.now() - started).toBeLessThan(1500);
  });
});
