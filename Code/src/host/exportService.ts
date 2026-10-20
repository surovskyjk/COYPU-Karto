// PDF and PNG export of print jobs through a headless Edge or Chromium rendering the print page
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";
import { paperSize } from "../core/print/printJob.ts";
import type { PrintJob } from "../core/print/printJob.ts";
import { screenUnitsPerMm } from "../core/render/view.ts";
import { resolveBrowserExecutable } from "./browserLocator.ts";
import { loadConfig, resolveConfiguredPath } from "./config.ts";

const maxPngPixels = 16000;
let browserPromise: Promise<Browser> | null = null;

// Shared headless browser, launched on first use
function exportBrowser(): Promise<Browser> {
  if (!browserPromise) {
    const executablePath = resolveBrowserExecutable(loadConfig().browserPath);
    if (!executablePath) throw new Error("No Edge, Chrome or Chromium installation found for export");
    browserPromise = chromium.launch({ executablePath, headless: true, args: ["--disable-background-networking", "--disable-component-update", "--no-default-browser-check"] });
  }
  return browserPromise;
}

// Close the shared headless browser
export async function closeExportBrowser(): Promise<void> {
  if (!browserPromise) return;
  const browser = await browserPromise.catch(() => null);
  browserPromise = null;
  await browser?.close();
}

// Deterministic file name from the paper, date and a hash of the job
function exportFileName(job: PrintJob, extension: string): string {
  const hash = createHash("sha256").update(JSON.stringify(job)).digest("hex").slice(0, 8);
  const date = (job.createdDate || "undated").replace(/[^0-9-]/g, "");
  return `coypuKarto-${job.paper}-${job.orientation}-${date}-${hash}.${extension}`;
}

// Render the print page of a registered job and write the PDF or PNG into the export folder
export async function exportPrintJob(format: "pdf" | "png", rawJob: unknown, jobId: string, baseUrl: string): Promise<{ fileName: string; filePath: string; droppedTimeCount: number }> {
  const job = rawJob as PrintJob;
  const outFolder = resolveConfiguredPath(loadConfig().exportFolder);
  mkdirSync(outFolder, { recursive: true });
  const [widthMm, heightMm] = paperSize(job);
  const widthPx = Math.round(widthMm * screenUnitsPerMm);
  const heightPx = Math.round(heightMm * screenUnitsPerMm);
  const scale = format === "png" ? Math.max(1, job.pngDpi / 96) : 1;
  if (format === "png" && Math.max(widthPx, heightPx) * scale > maxPngPixels) {
    throw new Error(`PNG would be ${Math.round(widthPx * scale)} × ${Math.round(heightPx * scale)} px, lower the resolution below ${Math.floor((maxPngPixels / Math.max(widthPx, heightPx)) * 96)} dpi`);
  }
  const browser = await exportBrowser();
  const context = await browser.newContext({ viewport: { width: widthPx, height: heightPx }, deviceScaleFactor: scale });
  try {
    const page = await context.newPage();
    await page.goto(`${baseUrl}/print/?job=${jobId}`, { waitUntil: "load" });
    await page.waitForFunction(() => window.kartoPrintReady === true, undefined, { timeout: 120000 });
    const report = await page.evaluate(() => window.kartoPrintReport);
    if (report?.error) throw new Error(report.error);
    const fileName = exportFileName(job, format);
    const filePath = join(outFolder, fileName);
    if (format === "pdf") {
      await page.emulateMedia({ media: "print" });
      await page.pdf({ path: filePath, width: `${widthMm}mm`, height: `${heightMm}mm`, printBackground: true, preferCSSPageSize: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
    } else {
      await page.screenshot({ path: filePath, type: "png", fullPage: false, clip: { x: 0, y: 0, width: widthPx, height: heightPx } });
    }
    return { fileName, filePath, droppedTimeCount: report?.droppedTimeCount ?? 0 };
  } finally {
    await context.close();
  }
}
