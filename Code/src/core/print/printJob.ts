// Print job model and pure page geometry: paper sizes, map frame, nice scales and the map view on paper
import type { Bbox, CrsGrid, LodLevel } from "../model/types.ts";
import type { DisplayState } from "../render/scene.ts";
import { sampleGrid, screenUnitsPerMm } from "../render/view.ts";
import type { ViewState } from "../render/view.ts";
import type { ScenarioState } from "../scenarioResolver.ts";

export type PaperName = "A4" | "A3" | "A2" | "A1" | "A0" | "custom";
export type LegendCorner = "bottomLeft" | "bottomRight" | "topLeft" | "topRight";

export const paperSizesMm: Record<Exclude<PaperName, "custom">, [number, number]> = {
  A4: [210, 297],
  A3: [297, 420],
  A2: [420, 594],
  A1: [594, 841],
  A0: [841, 1189],
};

export const niceScaleDenominators = [50000, 75000, 100000, 150000, 200000, 250000, 300000, 400000, 500000, 600000, 750000, 1000000, 1250000, 1500000, 2000000, 2500000, 3000000, 4000000, 5000000];

export interface PrintJob {
  paper: PaperName;
  orientation: "portrait" | "landscape";
  customWidthMm: number;
  customHeightMm: number;
  marginMm: number;
  crsCode: string;
  extent: Bbox | null;
  scaleMode: "fit" | "fixed";
  fixedScaleDenominator: number;
  snapToNiceScale: boolean;
  lod: 0 | LodLevel;
  scenario: ScenarioState;
  display: DisplayState;
  language: string;
  title: string;
  subtitle: string;
  author: string;
  createdDate: string;
  legendCorner: LegendCorner;
  pngDpi: number;
}

export interface PageGeometry {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  marginPx: number;
  titleHeightPx: number;
  colophonHeightPx: number;
  mapFrame: { x0: number; y0: number; x1: number; y1: number };
}

// Paper size in millimetres after applying the orientation
export function paperSize(job: Pick<PrintJob, "paper" | "orientation" | "customWidthMm" | "customHeightMm">): [number, number] {
  const [shortSide, longSide] = job.paper === "custom" ? [Math.min(job.customWidthMm, job.customHeightMm), Math.max(job.customWidthMm, job.customHeightMm)] : paperSizesMm[job.paper];
  return job.orientation === "landscape" ? [longSide, shortSide] : [shortSide, longSide];
}

// Page geometry in CSS pixels at 96 dpi with the title band, map frame and colophon band
export function pageGeometry(job: PrintJob): PageGeometry {
  const [widthMm, heightMm] = paperSize(job);
  const widthPx = widthMm * screenUnitsPerMm;
  const heightPx = heightMm * screenUnitsPerMm;
  const marginPx = job.marginMm * screenUnitsPerMm;
  const sizeFactor = Math.sqrt((widthMm * heightMm) / (420 * 297));
  const titleHeightPx = Math.max(56, 72 * sizeFactor);
  const colophonHeightPx = 26;
  return {
    widthMm,
    heightMm,
    widthPx,
    heightPx,
    marginPx,
    titleHeightPx,
    colophonHeightPx,
    mapFrame: { x0: marginPx, y0: marginPx + titleHeightPx, x1: widthPx - marginPx, y1: heightPx - marginPx - colophonHeightPx },
  };
}

// Nearest nice scale denominator not smaller than the given one, so the extent still fits
export function snapScale(denominator: number): number {
  return niceScaleDenominators.find((nice) => nice >= denominator * 0.999) ?? Math.ceil(denominator / 1000000) * 1000000;
}

// Map view on paper for the job: fit the extent or use a fixed true scale, optionally snapped to a nice scale
export function printView(job: PrintJob, geometry: PageGeometry, fallbackExtent: Bbox, grid: CrsGrid): { view: ViewState; trueScale: number } {
  const frame = geometry.mapFrame;
  const width = frame.x1 - frame.x0;
  const height = frame.y1 - frame.y0;
  const extent = job.extent ?? fallbackExtent;
  const centerX = (extent.minX + extent.maxX) / 2;
  const centerY = (extent.minY + extent.maxY) / 2;
  const scaleFactor = Math.max(sampleGrid(grid, grid.scaleFactor, centerX, centerY), 1e-9);
  let trueScale: number;
  if (job.scaleMode === "fixed") {
    trueScale = Math.max(1000, job.fixedScaleDenominator);
  } else {
    const padding = 12;
    const metresPerUnit = Math.max((extent.maxX - extent.minX) / Math.max(width - 2 * padding, 1), (extent.maxY - extent.minY) / Math.max(height - 2 * padding, 1));
    trueScale = (metresPerUnit * screenUnitsPerMm * 1000) / scaleFactor;
    if (job.snapToNiceScale) trueScale = snapScale(trueScale);
  }
  const metresPerUnit = (trueScale * scaleFactor) / (screenUnitsPerMm * 1000);
  const view: ViewState = { centerX, centerY, metresPerUnit, width, height, unitsPerMm: screenUnitsPerMm };
  return { view, trueScale };
}

// Rounded scale bar segment length in metres and its subdivision count for a true scale and maximum width
export function scaleBarSpec(trueScale: number, maxWidthPx: number): { lengthM: number; widthPx: number; divisions: number } {
  const metresPerPx = trueScale / (screenUnitsPerMm * 1000);
  const maxMetres = maxWidthPx * metresPerPx;
  const exponent = Math.pow(10, Math.floor(Math.log10(Math.max(maxMetres, 1))));
  let lengthM = exponent;
  for (const factor of [5, 4, 2, 1]) {
    if (factor * exponent <= maxMetres) {
      lengthM = factor * exponent;
      break;
    }
  }
  const leading = Number(String(lengthM)[0]);
  const divisions = leading === 5 ? 5 : leading === 4 ? 4 : leading === 2 ? 4 : 5;
  return { lengthM, widthPx: lengthM / metresPerPx, divisions };
}
