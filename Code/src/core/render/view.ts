// View transform between world metres and output units, scale denominators and level of detail selection
import type { Bbox, CrsGrid, LodLevel } from "../model/types.ts";

export interface ViewState {
  centerX: number;
  centerY: number;
  metresPerUnit: number;
  width: number;
  height: number;
  unitsPerMm: number;
}

export interface LodThresholds {
  lod1MinScaleDenominator: number;
  lod3MaxScaleDenominator: number;
}

export const screenUnitsPerMm = 96 / 25.4;
export const defaultLodThresholds: LodThresholds = { lod1MinScaleDenominator: 1000000, lod3MaxScaleDenominator: 350000 };

// Output units of a world point
export function worldToScreen(view: ViewState, x: number, y: number): [number, number] {
  return [(x - view.centerX) / view.metresPerUnit + view.width / 2, (view.centerY - y) / view.metresPerUnit + view.height / 2];
}

// World point of output units
export function screenToWorld(view: ViewState, sx: number, sy: number): [number, number] {
  return [(sx - view.width / 2) * view.metresPerUnit + view.centerX, view.centerY - (sy - view.height / 2) * view.metresPerUnit];
}

// Grid scale denominator of the view, before the local CRS scale factor correction
export function scaleDenominator(view: ViewState): number {
  return view.metresPerUnit * view.unitsPerMm * 1000;
}

// Level of detail of a scale denominator
export function lodForScale(denominator: number, thresholds: LodThresholds = defaultLodThresholds): LodLevel {
  if (denominator >= thresholds.lod1MinScaleDenominator) return 1;
  if (denominator > thresholds.lod3MaxScaleDenominator) return 2;
  return 3;
}

// View that fits a bounding box into the output size with a margin in output units
export function fitView(bbox: Bbox, width: number, height: number, margin: number, unitsPerMm = screenUnitsPerMm): ViewState {
  const spanX = Math.max(bbox.maxX - bbox.minX, 1);
  const spanY = Math.max(bbox.maxY - bbox.minY, 1);
  const metresPerUnit = Math.max(spanX / Math.max(width - 2 * margin, 1), spanY / Math.max(height - 2 * margin, 1));
  return { centerX: (bbox.minX + bbox.maxX) / 2, centerY: (bbox.minY + bbox.maxY) / 2, metresPerUnit, width, height, unitsPerMm };
}

// World bounding box visible in a view
export function viewBbox(view: ViewState): Bbox {
  const halfWidth = (view.width / 2) * view.metresPerUnit;
  const halfHeight = (view.height / 2) * view.metresPerUnit;
  return { minX: view.centerX - halfWidth, minY: view.centerY - halfHeight, maxX: view.centerX + halfWidth, maxY: view.centerY + halfHeight };
}

// Bilinear sample of a CRS grid value at a world point, clamped to the grid
export function sampleGrid(grid: CrsGrid, values: readonly number[], x: number, y: number): number {
  const column = Math.max(0, Math.min(grid.columns - 1.000001, (x - grid.minX) / grid.stepX));
  const row = Math.max(0, Math.min(grid.rows - 1.000001, (y - grid.minY) / grid.stepY));
  const column0 = Math.floor(column);
  const row0 = Math.floor(row);
  const tx = column - column0;
  const ty = row - row0;
  const at = (c: number, r: number) => values[r * grid.columns + c] ?? 0;
  const top = at(column0, row0) * (1 - tx) + at(column0 + 1, row0) * tx;
  const bottom = at(column0, row0 + 1) * (1 - tx) + at(column0 + 1, row0 + 1) * tx;
  return top * (1 - ty) + bottom * ty;
}

// True scale denominator at the view centre, corrected by the CRS point scale factor
export function trueScaleDenominator(view: ViewState, grid: CrsGrid): number {
  return scaleDenominator(view) / Math.max(sampleGrid(grid, grid.scaleFactor, view.centerX, view.centerY), 1e-9);
}

// Angle in degrees between grid north and true north at the view centre
export function convergenceAt(grid: CrsGrid, x: number, y: number): number {
  return sampleGrid(grid, grid.convergenceDeg, x, y);
}
