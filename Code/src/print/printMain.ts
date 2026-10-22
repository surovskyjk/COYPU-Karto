// Print page: loads a job from the local host, composes the vector page and signals readiness to the exporter
import { createTranslator } from "../core/i18n/i18n.ts";
import { CachedTextMeasurer } from "../core/labels/textMeasure.ts";
import type { CompiledNetwork, ProjectedBasemap } from "../core/model/types.ts";
import { composePrintPage } from "../core/print/printComposer.ts";
import type { PrintJob } from "../core/print/printJob.ts";
import { svgStyleRules } from "../core/render/svgPainter.ts";
import { DomTextMeasurer } from "../viewer/domMeasurer.ts";
import { fontFaceCss, preloadFonts } from "../viewer/fontFaceCss.ts";

declare global {
  interface Window {
    kartoPrintReady?: boolean;
    kartoPrintReport?: { droppedTimeCount: number; trueScale: number; lod: number; insetTitles: string[]; skippedInsets: string[]; error?: string };
  }
}

// Fetch JSON from the local host
async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

async function main(): Promise<void> {
  const root = document.getElementById("printRoot") as HTMLDivElement;
  const params = new URLSearchParams(location.search);
  const jobId = params.get("job") ?? "";
  const isPreview = params.get("preview") === "1";
  document.body.classList.toggle("isPreview", isPreview);
  document.body.classList.toggle("isRaster", params.get("raster") === "1");
  const fontStyle = document.createElement("style");
  fontStyle.textContent = fontFaceCss((fileName) => `/fonts/${fileName}`);
  document.head.append(fontStyle);
  const job = await fetchJson<PrintJob>(`/api/printJobs/${jobId}`);
  const [network, basemap, state] = await Promise.all([
    fetchJson<CompiledNetwork>(`/api/network?crs=${encodeURIComponent(job.crsCode)}`),
    fetchJson<ProjectedBasemap>(`/api/basemap?crs=${encodeURIComponent(job.crsCode)}`),
    fetchJson<{ version: string; config: { lod: { lod1MinScaleDenominator: number; lod3MaxScaleDenominator: number } } }>("/api/state"),
  ]);
  await preloadFonts();
  const translator = createTranslator(job.language);
  const measurer = new CachedTextMeasurer(new DomTextMeasurer(document.body, svgStyleRules()));
  const result = composePrintPage({ network, basemap, job, translator, measurer, lodThresholds: state.config.lod, kartoVersion: state.version });
  const pageStyle = document.createElement("style");
  pageStyle.textContent = `@page{size:${result.widthMm}mm ${result.heightMm}mm;margin:0}`;
  document.head.append(pageStyle);
  root.innerHTML = result.svg;
  document.title = `COYPU Karto – ${job.paper} 1:${Math.round(result.trueScale)}`;
  window.kartoPrintReport = { droppedTimeCount: result.droppedTimeCount, trueScale: result.trueScale, lod: result.lod, insetTitles: result.insetTitles, skippedInsets: result.skippedInsets };
  window.kartoPrintReady = true;
  if (isPreview) window.parent.postMessage({ kind: "kartoPrintPreview", report: window.kartoPrintReport }, location.origin);
}

main().catch((error: Error) => {
  window.kartoPrintReport = { droppedTimeCount: 0, trueScale: 0, lod: 0, insetTitles: [], skippedInsets: [], error: error.message };
  window.kartoPrintReady = true;
  const root = document.getElementById("printRoot");
  if (root) root.textContent = error.message;
});
