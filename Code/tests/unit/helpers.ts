// Shared helpers of the unit tests: fixture paths and a compiled fixture network
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compileNetwork } from "../../src/host/compiler.ts";
import type { NetworkSettings } from "../../src/host/config.ts";
import { loadVehicleAliases } from "../../src/host/config.ts";
import { readCoypuArchive } from "../../src/host/coypuReader.ts";
import { buildLineSource } from "../../src/host/lineSource.ts";
import type { LineSource } from "../../src/host/lineSource.ts";
import type { CompiledNetwork } from "../../src/core/model/types.ts";
import { writeSyntheticNetwork } from "../../tools/makeSyntheticNetwork.ts";

export const codeFolder = resolve(fileURLToPath(new URL("../..", import.meta.url)));
export const fixturePath = join(codeFolder, "tests/fixtures/kralupyNeratovice092.coypu");
export const referencePath = join(codeFolder, "tests/fixtures/kralupyNeratovice092.reference.json");
export const scheduleFixturePath = join(codeFolder, "tests/fixtures/kralupyLouny110.schedule.json");

export const testSettings: NetworkSettings = {
  stationMergeDistanceM: 300,
  hubPopulationRank3: 50000,
  hubPopulationRank2: 10000,
  uncategorizedAs: "regional",
  simplifyToleranceM: { lod1: 150, lod2: 30, lod3: 4 },
};

// Line source of the real COYPU fixture
export async function loadFixtureSource(): Promise<LineSource> {
  const result = await readCoypuArchive(fixturePath);
  if (result.kind !== "ok") throw new Error(`fixture unreadable: ${result.kind}`);
  return buildLineSource("kralupyNeratovice092.coypu", result.dataset, loadVehicleAliases(), result.project, result.projectError);
}

// Line sources of the synthetic network written into a fresh temporary folder
export async function loadSyntheticSources(): Promise<LineSource[]> {
  const folder = mkdtempSync(join(tmpdir(), "kartoSynthetic"));
  const sources: LineSource[] = [];
  for (const filePath of writeSyntheticNetwork(folder)) {
    const result = await readCoypuArchive(filePath);
    if (result.kind !== "ok") throw new Error(`synthetic file unreadable: ${filePath}`);
    sources.push(buildLineSource(filePath.slice(folder.length + 1), result.dataset, loadVehicleAliases(), result.project, result.projectError));
  }
  return sources;
}

// Compile sources with the default test settings in S-JTSK
export function compileSources(sources: LineSource[], crsCode = "EPSG:5514"): CompiledNetwork {
  return compileNetwork({ sources, reports: [], crsCode, settings: testSettings, overrides: { aliases: {} } });
}
