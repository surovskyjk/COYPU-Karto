// Basemap tests: every boundary drawn once, layers gated by level of detail, culling, default visibility and the country extent
import { describe, expect, it } from "vitest";
import type { BasemapLayerKey, ProjectedBasemap } from "../../src/core/model/types.ts";
import { basemapDrawing } from "../../src/core/render/basemapDraw.ts";
import { buildScene } from "../../src/core/render/scene.ts";
import { basemapStyleOf } from "../../src/core/render/styles.ts";
import { defaultScenarioState } from "../../src/core/scenarioResolver.ts";
import { projectedBasemap } from "../../src/host/basemapService.ts";
import { compileSources, loadFixtureSource } from "./helpers.ts";

const basemap: ProjectedBasemap = projectedBasemap("EPSG:5514");
const network = compileSources([await loadFixtureSource()]);
const layerOf = (key: BasemapLayerKey) => basemap.layers.find((layer) => layer.key === key);

// Undirected segment keys of every part of a layer at a level of detail
function segmentKeys(key: BasemapLayerKey, lod: "lod1" | "lod2" | "lod3"): Set<string> {
  const keys = new Set<string>();
  for (const feature of layerOf(key)?.lods[lod] ?? []) {
    for (const part of feature.parts) {
      for (let index = 2; index < part.length; index += 2) {
        const first = `${part[index - 2]},${part[index - 1]}`;
        const second = `${part[index]},${part[index + 1]}`;
        keys.add(first < second ? `${first}|${second}` : `${second}|${first}`);
      }
    }
  }
  return keys;
}

describe("basemap boundaries", () => {
  it("draws every boundary once: state, region, district and municipal lines share no segment", () => {
    for (const lod of ["lod1", "lod2", "lod3"] as const) {
      const sets = (["border", "regions", "districts", "municipalities"] as const).map((key) => segmentKeys(key, lod));
      for (let first = 0; first < sets.length; first += 1) {
        for (let second = first + 1; second < sets.length; second += 1) {
          const shared = [...(sets[first] as Set<string>)].filter((segment) => (sets[second] as Set<string>).has(segment));
          expect(shared, `${lod} layers ${first} and ${second}`).toHaveLength(0);
        }
      }
    }
  });

  it("adds districts from LOD 2 and municipalities at LOD 3 only", () => {
    expect(layerOf("border")?.lods.lod1.length).toBeGreaterThan(0);
    expect(layerOf("regions")?.lods.lod1.length).toBeGreaterThan(0);
    expect(layerOf("districts")?.lods.lod1).toHaveLength(0);
    expect(layerOf("districts")?.lods.lod2.length).toBeGreaterThan(0);
    expect(layerOf("municipalities")?.lods.lod2).toHaveLength(0);
    expect(layerOf("municipalities")?.lods.lod3.length).toBeGreaterThan(10000);
    expect(layerOf("municipalities")?.kind).toBe("line");
  });

  it("ships the main rivers in the overview and more of them when zoomed in, and the motorways", () => {
    const rivers = layerOf("rivers");
    expect(rivers?.lods.lod1.every((feature) => feature.rank === 1)).toBe(true);
    expect(rivers?.lods.lod1.map((feature) => feature.name)).toEqual(expect.arrayContaining(["Labe", "Vltava", "Morava", "Odra"]));
    expect(rivers?.lods.lod3.length).toBeGreaterThan(rivers?.lods.lod2.length ?? 0);
    expect(layerOf("highways")?.lods.lod1.map((feature) => feature.name)).toEqual(expect.arrayContaining(["D1", "D5", "D11"]));
  });
});

describe("basemap drawing", () => {
  const scene = buildScene(network, basemap, defaultScenarioState, { colorMode: "classic", layers: { municipalities: true }, locale: "cs-CZ", uncategorizedAs: "regional" }, 3);

  it("treats layers a saved setting does not mention as visible and hides switched off layers", () => {
    expect(scene.basemapLayers.map((entry) => entry.layer.key)).toEqual(["border", "regions", "districts", "municipalities", "rivers", "highways"]);
    const hidden = buildScene(network, basemap, defaultScenarioState, { colorMode: "classic", layers: { rivers: false, highways: false }, locale: "cs-CZ", uncategorizedAs: "regional" }, 1);
    expect(hidden.basemapLayers.map((entry) => entry.layer.key)).toEqual(["border", "regions"]);
  });

  it("draws only the features reaching into the view, in a fixed order with the state border last", () => {
    const style = basemapStyleOf("travelTimes");
    const everything = basemapDrawing(scene, style, network.countryBbox);
    const local = basemapDrawing(scene, style, network.bbox);
    const count = (drawing: typeof everything, key: string) => drawing.passes.filter((pass) => pass.key === key).reduce((sum, pass) => sum + pass.parts.length, 0);
    expect(count(local, "municipalities")).toBeLessThan(count(everything, "municipalities") / 20);
    expect(everything.passes[everything.passes.length - 1]?.key).toBe("border");
    expect(everything.borderRings?.length).toBeGreaterThan(0);
  });
});

describe("country extent", () => {
  it("covers the whole of Czechia even when the data is a single short line", () => {
    const { bbox, countryBbox, crs } = network;
    expect(countryBbox.minX).toBeLessThan(bbox.minX);
    expect(countryBbox.maxX).toBeGreaterThan(bbox.maxX);
    expect(countryBbox.maxX - countryBbox.minX).toBeGreaterThan(450000);
    expect(crs.grid.minX).toBeLessThanOrEqual(countryBbox.minX);
    expect(crs.grid.minX + crs.grid.stepX * (crs.grid.columns - 1)).toBeGreaterThanOrEqual(countryBbox.maxX - crs.grid.stepX);
  });
});
