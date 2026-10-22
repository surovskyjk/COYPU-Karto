// Loads the WGS84 basemap asset and projects it into the display CRS, cached per CRS
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { BasemapFeature, BasemapLayer, BasemapLayerKey, ProjectedBasemap } from "../core/model/types.ts";
import { basemapLayerKeys } from "../core/model/types.ts";
import { codeRoot } from "./config.ts";
import { createProjector } from "./projection.ts";

const basemapPath = resolve(codeRoot, "assets/basemap/basemap.json");
const layerKinds: Record<BasemapLayerKey, "polygon" | "line"> = { border: "polygon", regions: "polygon", rivers: "line", highways: "line", municipalities: "polygon" };
const projectedCache = new Map<string, ProjectedBasemap>();

interface StoredBasemap {
  layers: Array<{ key: BasemapLayerKey; kind: "polygon" | "line"; source: string; lods: BasemapLayer["lods"] }>;
}

// Read the stored WGS84 basemap, an empty one when the asset was never built
function readStoredBasemap(): StoredBasemap {
  if (!existsSync(basemapPath)) return { layers: [] };
  return JSON.parse(readFileSync(basemapPath, "utf8")) as StoredBasemap;
}

// Basemap projected into a display CRS with every layer key present, empty layers for unbuilt ones
export function projectedBasemap(crsCode: string): ProjectedBasemap {
  const cached = projectedCache.get(crsCode);
  if (cached) return cached;
  const projector = createProjector(crsCode);
  const stored = readStoredBasemap();
  const projectFeature = (feature: BasemapFeature): BasemapFeature => ({
    name: feature.name,
    code: feature.code,
    parts: feature.parts.map((part) => {
      const projected: number[] = [];
      for (let index = 0; index < part.length; index += 2) {
        const [x, y] = projector.forward(part[index] as number, part[index + 1] as number);
        projected.push(Math.round(x), Math.round(y));
      }
      return projected;
    }),
  });
  const layers: BasemapLayer[] = basemapLayerKeys.map((key) => {
    const storedLayer = stored.layers.find((layer) => layer.key === key);
    if (!storedLayer) return { key, kind: layerKinds[key], source: "", lods: { lod1: [], lod2: [], lod3: [] } };
    return {
      key,
      kind: storedLayer.kind,
      source: storedLayer.source,
      lods: { lod1: storedLayer.lods.lod1.map(projectFeature), lod2: storedLayer.lods.lod2.map(projectFeature), lod3: storedLayer.lods.lod3.map(projectFeature) },
    };
  });
  const sources = [...new Set(layers.map((layer) => layer.source).filter((source) => source.length > 0))];
  const basemap: ProjectedBasemap = { crsCode, layers, sources };
  projectedCache.set(crsCode, basemap);
  return basemap;
}
