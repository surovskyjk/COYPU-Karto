// Command line interface: compile the network, export PDF, PNG or HTML maps from presets without the studio
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig, resolveConfiguredPath } from "./config.ts";
import { DataCatalog } from "./dataCatalog.ts";

// Value of a --name option from the argument list
function optionValue(argumentsList: string[], optionName: string): string | undefined {
  const index = argumentsList.indexOf(`--${optionName}`);
  return index >= 0 ? argumentsList[index + 1] : undefined;
}

// Print the usage text
function printUsage(): void {
  console.log([
    "COYPU Karto CLI",
    "  node src/host/cli.ts compile [--data <folder>] [--crs EPSG:5514] [--out network.json]",
    "  node src/host/cli.ts export --format pdf|png|html --preset <preset.json> [--data <folder>] [--out <folder>]",
  ].join("\n"));
}

// Compile the data folder and print a summary, optionally writing the compiled network as JSON
async function runCompile(argumentsList: string[]): Promise<void> {
  const config = loadConfig();
  const dataFolder = optionValue(argumentsList, "data");
  const catalog = new DataCatalog(dataFolder ? resolve(process.cwd(), dataFolder) : resolveConfiguredPath(config.dataFolder));
  const scan = await catalog.scan();
  const network = await catalog.network(optionValue(argumentsList, "crs") ?? config.crsCode, config.network);
  for (const report of scan.reports) {
    console.log(`${report.status.padEnd(9)} ${report.fileName} ${report.lineNumber} ${report.lineName} ${report.okScenarioCount}/${report.scenarioCount} ${report.message}`);
  }
  console.log(`lines ${network.lines.length}, stations ${network.stations.length}, crs ${network.crs.code}, hash ${network.contentHash.slice(0, 12)}`);
  for (const warning of network.warnings) console.log(`warning: ${warning}`);
  const outPath = optionValue(argumentsList, "out");
  if (outPath) {
    const absolutePath = resolve(process.cwd(), outPath);
    writeFileSync(absolutePath, JSON.stringify(network), "utf8");
    console.log(`written ${absolutePath}`);
  }
}

// Run an export job described by a preset file
async function runExport(argumentsList: string[]): Promise<void> {
  const format = optionValue(argumentsList, "format");
  const presetPath = optionValue(argumentsList, "preset");
  if (!format || !presetPath) {
    printUsage();
    process.exit(2);
  }
  const config = loadConfig();
  const outFolder = resolve(process.cwd(), optionValue(argumentsList, "out") ?? resolveConfiguredPath(config.exportFolder));
  mkdirSync(outFolder, { recursive: true });
  const { runExportPreset } = await import("./exportRunner.ts");
  const dataFolder = optionValue(argumentsList, "data");
  const written = await runExportPreset(format, resolve(process.cwd(), presetPath), outFolder, dataFolder ? resolve(process.cwd(), dataFolder) : undefined);
  for (const filePath of written) console.log(`written ${filePath}`);
}

const [command, ...rest] = process.argv.slice(2);
if (command === "compile") await runCompile(rest);
else if (command === "export") await runExport(rest);
else printUsage();
