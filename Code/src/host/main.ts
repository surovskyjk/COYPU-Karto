// Entry point of the desktop application: scan data, start the local host and open the studio in an Edge app window
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { resolveBrowserExecutable } from "./browserLocator.ts";
import { codeRoot, loadConfig, resolveConfiguredPath } from "./config.ts";
import { DataCatalog } from "./dataCatalog.ts";
import { closeExportBrowser, exportPrintJob } from "./exportService.ts";
import { exportHtmlPreset } from "./htmlExporter.ts";
import { startHostServer } from "./server.ts";

const heartbeatTimeoutMs = 45000;
const argumentsList = process.argv.slice(2);
const isHeadless = argumentsList.includes("--no-browser");
const portIndex = argumentsList.indexOf("--port");
const preferredPort = portIndex >= 0 ? Number(argumentsList[portIndex + 1]) : 0;

// Value following a command line option, undefined when the option is absent
function optionValue(optionName: string): string | undefined {
  const index = argumentsList.indexOf(`--${optionName}`);
  return index >= 0 ? argumentsList[index + 1] : undefined;
}

// Profile folder of the dedicated app window, kept outside the repository
function appProfileFolder(): string {
  const base = process.env["LOCALAPPDATA"] ?? join(homedir(), ".local", "share");
  const folder = join(base, "COYPU Karto", "edge");
  mkdirSync(folder, { recursive: true });
  return folder;
}

async function main(): Promise<void> {
  if (!existsSync(resolve(codeRoot, "dist/web/studio/index.html"))) {
    console.error("The studio is not built yet. Run: npm run build");
    process.exit(1);
  }
  const config = loadConfig();
  const dataOption = optionValue("data");
  const dataFolder = dataOption ? resolve(process.cwd(), dataOption) : resolveConfiguredPath(config.dataFolder);
  mkdirSync(dataFolder, { recursive: true });
  const catalog = new DataCatalog(dataFolder);
  const scan = await catalog.scan();
  console.log(`COYPU Karto: ${scan.sources.length} line(s) loaded from ${dataFolder}`);

  const host = await startHostServer(catalog, {
    exportPrint: (format, job, jobId, baseUrl) => exportPrintJob(format, job, jobId, baseUrl),
    exportHtml: (preset, isReportOnly) => exportHtmlPreset(catalog, preset, isReportOnly),
  }, preferredPort);
  console.log(`COYPU Karto studio: ${host.baseUrl}/studio/`);

  catalog.watch(async () => {
    await catalog.scan();
    host.notifyDataChanged();
    console.log("data folder changed, network recompiled");
  });

  const shutdown = async () => {
    catalog.close();
    await closeExportBrowser();
    await host.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  if (isHeadless) return;
  const browserPath = resolveBrowserExecutable(config.browserPath);
  if (!browserPath) {
    console.log("No Edge or Chrome found, open the address above in any browser.");
    return;
  }
  const child = spawn(browserPath, [`--app=${host.baseUrl}/studio/`, `--user-data-dir=${appProfileFolder()}`, "--no-first-run", "--no-default-browser-check", "--window-size=1600,1000"], { stdio: "ignore", detached: false });
  const startedAt = Date.now();
  child.on("exit", () => {
    if (Date.now() - startedAt > 5000) void shutdown();
  });
  setInterval(() => {
    if (Date.now() - host.lastHeartbeat() > heartbeatTimeoutMs && Date.now() - startedAt > heartbeatTimeoutMs) void shutdown();
  }, 5000);
}

await main();
