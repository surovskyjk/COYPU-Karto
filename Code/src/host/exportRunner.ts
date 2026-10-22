// Runs PDF, PNG and HTML exports from preset files for the command line interface
import { readFileSync } from "node:fs";
import { loadConfig, resolveConfiguredPath } from "./config.ts";
import { DataCatalog } from "./dataCatalog.ts";
import { closeExportBrowser, exportPrintJob } from "./exportService.ts";
import { exportHtmlPreset } from "./htmlExporter.ts";
import { startHostServer } from "./server.ts";

// Export one preset into the output folder and return the written file paths
export async function runExportPreset(format: string, presetPath: string, outFolder: string, dataFolder?: string): Promise<string[]> {
  process.env["KARTO_EXPORT_FOLDER"] = outFolder;
  const config = loadConfig();
  const preset = JSON.parse(readFileSync(presetPath, "utf8")) as Record<string, unknown>;
  const catalog = new DataCatalog(dataFolder ?? resolveConfiguredPath(config.dataFolder));
  await catalog.scan();
  if (format === "html") {
    const result = await exportHtmlPreset(catalog, preset, false, outFolder);
    if (result.report.isOverBudget) console.warn(`warning: ${Math.round(result.report.totalBytes / 1024)} kB exceeds the ${config.export.htmlBudgetKb} kB budget`);
    return result.files.map((file) => file.filePath);
  }
  if (format !== "pdf" && format !== "png") throw new Error(`unknown export format ${format}`);
  const host = await startHostServer(catalog, {
    exportPrint: (printFormat, job, jobId, baseUrl) => exportPrintJob(printFormat, job, jobId, baseUrl),
    exportHtml: (htmlPreset, isReportOnly) => exportHtmlPreset(catalog, htmlPreset, isReportOnly),
  });
  try {
    const response = await fetch(`${host.baseUrl}/api/export/${format}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: host.baseUrl }, body: JSON.stringify(preset) });
    const result = (await response.json()) as { filePath?: string; droppedTimeCount?: number; error?: string };
    if (!response.ok || !result.filePath) throw new Error(result.error ?? `export failed with status ${response.status}`);
    if (result.droppedTimeCount) console.warn(`warning: ${result.droppedTimeCount} travel time label(s) could not be placed`);
    return [result.filePath];
  } finally {
    await closeExportBrowser();
    await host.close();
  }
}
