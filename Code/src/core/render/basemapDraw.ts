// Basemap drawing passes shared by the canvas and the SVG painter: fixed stroke order, rank widths and culling to the visible box
import type { BasemapFeature, Bbox } from "../model/types.ts";
import type { Scene } from "./scene.ts";
import { basemapStroke, basemapStrokeOrder } from "./styles.ts";
import type { BasemapLineKey, BasemapStyle, LayerStroke } from "./styles.ts";

export interface BasemapPass {
  key: BasemapLineKey;
  stroke: LayerStroke;
  isClosed: boolean;
  parts: number[][];
}

export interface BasemapDrawing {
  borderRings: number[][] | null;
  passes: BasemapPass[];
}

const featureBoxes = new WeakMap<BasemapFeature, Bbox>();

// Bounding box of a feature in world metres, computed once per feature object
export function featureBbox(feature: BasemapFeature): Bbox {
  const cached = featureBoxes.get(feature);
  if (cached) return cached;
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const part of feature.parts) {
    for (let index = 0; index < part.length; index += 2) {
      const x = part[index] as number;
      const y = part[index + 1] as number;
      if (x < box.minX) box.minX = x;
      if (x > box.maxX) box.maxX = x;
      if (y < box.minY) box.minY = y;
      if (y > box.maxY) box.maxY = y;
    }
  }
  featureBoxes.set(feature, box);
  return box;
}

// True when two boxes overlap
function boxesTouch(left: Bbox, right: Bbox): boolean {
  return left.maxX >= right.minX && left.minX <= right.maxX && left.maxY >= right.minY && left.minY <= right.maxY;
}

// Parts of the features that reach into the visible box
function visibleParts(features: readonly BasemapFeature[], box: Bbox): number[][] {
  const parts: number[][] = [];
  for (const feature of features) if (boxesTouch(featureBbox(feature), box)) parts.push(...feature.parts);
  return parts;
}

// Border rings for the paper fill and the line passes of the scene basemap within a world box
export function basemapDrawing(scene: Scene, style: BasemapStyle, box: Bbox): BasemapDrawing {
  const byKey = new Map(scene.basemapLayers.map((entry) => [entry.layer.key, entry]));
  const border = byKey.get("border");
  const passes: BasemapPass[] = [];
  if (border && style.borderBand) passes.push({ key: "border", stroke: style.borderBand, isClosed: true, parts: border.features.flatMap((feature) => feature.parts) });
  for (const key of basemapStrokeOrder) {
    const entry = byKey.get(key);
    if (!entry) continue;
    const isClosed = entry.layer.kind === "polygon";
    if (key === "rivers") {
      for (const rank of [3, 2, 1]) {
        const parts = visibleParts(entry.features.filter((feature) => (feature.rank || 3) === rank), box);
        if (parts.length > 0) passes.push({ key, stroke: basemapStroke(style, key, scene.lod, rank), isClosed, parts });
      }
      continue;
    }
    const parts = key === "border" ? entry.features.flatMap((feature) => feature.parts) : visibleParts(entry.features, box);
    if (parts.length > 0) passes.push({ key, stroke: basemapStroke(style, key, scene.lod), isClosed, parts });
  }
  return { borderRings: border && style.outside !== style.inside ? border.features.flatMap((feature) => feature.parts) : null, passes };
}
