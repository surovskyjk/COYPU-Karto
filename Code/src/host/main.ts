// Entry point of the desktop application: scan data, start the local host and open the studio in an Edge app window
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { resolveBrowserExecutable } from "./browserLocator.ts";
import { codeRoot, loadConfig, resolveConfiguredPath } from "./config.ts";
import { DataCatalog } from "./dataCatalog.ts";
import { closeExportBrowser, exportPrintJob } from "./exportService.ts";
import { exportHtmlPreset } from "./htmlExporter.ts";
import { startHostServer } from "./server.ts";

const heartbeatTimeoutMs = 5 * 60 * 1000;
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

// Newest modification time of any file below a folder
function newestModification(folderPath: string): number {
  let newest = 0;
  for (const entryName of readdirSync(folderPath)) {
    const entryPath = join(folderPath, entryName);
    const stats = statSync(entryPath);
    newest = Math.max(newest, stats.isDirectory() ? newestModification(entryPath) : stats.mtimeMs);
  }
  return newest;
}

// Build the studio and the embed runtime when they are missing or older than the sources, release packages ship them prebuilt
function ensureBuilt(): void {
  const outputs = [resolve(codeRoot, "dist/web/studio/index.html"), resolve(codeRoot, "dist/embed/kartoEmbed.js")];
  if (existsSync(resolve(codeRoot, "release.json"))) {
    if (outputs.every((outputPath) => existsSync(outputPath))) return;
    console.error("The release package is incomplete, download and extract it again");
    process.exit(1);
  }
  const builtAt = Math.min(...outputs.map((outputPath) => (existsSync(outputPath) ? statSync(outputPath).mtimeMs : 0)));
  if (builtAt > newestModification(resolve(codeRoot, "src"))) return;
  console.log("Building the studio and the embed runtime…");
  const viteBin = resolve(codeRoot, "node_modules/vite/bin/vite.js");
  for (const extra of [[], ["--config", "vite.embed.config.ts"]]) {
    const result = spawnSync(process.execPath, [viteBin, "build", ...extra], { cwd: codeRoot, stdio: "inherit" });
    if (result.status !== 0) {
      console.error("Build failed, run npm install and npm run build in the Code folder");
      process.exit(1);
    }
  }
}

async function main(): Promise<void> {
  ensureBuilt();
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
