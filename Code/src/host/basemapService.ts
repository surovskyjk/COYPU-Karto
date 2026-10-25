// Loads the WGS84 basemap asset and projects it into the display CRS, cached per CRS
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { decodeStoredPart, storedBasemapVersion } from "../core/codec/basemapStore.ts";
import type { StoredBasemap } from "../core/codec/basemapStore.ts";
import type { BasemapFeature, BasemapLayer, BasemapLayerKey, ProjectedBasemap } from "../core/model/types.ts";
import { basemapLayerKeys } from "../core/model/types.ts";
import { codeRoot } from "./config.ts";
import { createProjector } from "./projection.ts";

const basemapPath = resolve(codeRoot, "assets/basemap/basemap.json");
const layerKinds: Record<BasemapLayerKey, "polygon" | "line"> = { border: "polygon", regions: "line", districts: "line", municipalities: "line", rivers: "line", highways: "line" };
const lodNames = ["lod1", "lod2", "lod3"] as const;
const projectedCache = new Map<string, ProjectedBasemap>();

interface WgsLayer {
  key: BasemapLayerKey;
  kind: "polygon" | "line";
  source: string;
  lods: BasemapLayer["lods"];
}

interface LegacyBasemap {
  layers: Array<{ key: BasemapLayerKey; kind: "polygon" | "line"; source: string; lods: Record<"lod1" | "lod2" | "lod3", Array<{ name: string; code: string; parts: number[][] }>> }>;
}

// Read the stored WGS84 basemap with interleaved longitude and latitude parts, empty when the asset was never built
function readStoredBasemap(): WgsLayer[] {
  if (!existsSync(basemapPath)) return [];
  const stored = JSON.parse(readFileSync(basemapPath, "utf8")) as StoredBasemap | LegacyBasemap;
  if ("version" in stored && stored.version === storedBasemapVersion) {
    return stored.layers.map((layer) => {
      const lods = {} as BasemapLayer["lods"];
      for (const lodName of lodNames) lods[lodName] = layer.lods[lodName].map(([name, code, rank, parts]) => ({ name, code, rank, parts: parts.map(decodeStoredPart) }));
      return { key: layer.key, kind: layer.kind, source: layer.source, lods };
    });
  }
  return (stored as LegacyBasemap).layers.map((layer) => {
    const lods = {} as BasemapLayer["lods"];
    for (const lodName of lodNames) lods[lodName] = layer.lods[lodName].map((feature) => ({ ...feature, rank: 1 }));
    return { ...layer, lods };
  });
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
    rank: feature.rank,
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
    const storedLayer = stored.find((layer) => layer.key === key);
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
