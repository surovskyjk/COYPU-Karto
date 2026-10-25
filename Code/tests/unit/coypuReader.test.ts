// Reader tests: valid v2 fixture, v1 archive without dataset, corrupt archives and schema mismatches
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { probeArchive, readCoypuArchive } from "../../src/host/coypuReader.ts";
import { fixturePath } from "./helpers.ts";

const scratchFolder = mkdtempSync(join(tmpdir(), "kartoReader"));

// Write a ZIP archive with the given entries into the scratch folder
function writeZip(fileName: string, entries: Record<string, string>): string {
  const filePath = join(scratchFolder, fileName);
  const zipEntries: Record<string, Uint8Array> = {};
  for (const [entryName, text] of Object.entries(entries)) zipEntries[entryName] = strToU8(text);
  writeFileSync(filePath, zipSync(zipEntries));
  return filePath;
}

describe("readCoypuArchive", () => {
  it("reads and validates the Karto dataset of a COYPU v2 archive", async () => {
    const result = await readCoypuArchive(fixturePath);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.dataset.line.lineNumber).toBe("092");
    expect(result.dataset.stops).toHaveLength(6);
    expect(result.dataset.travelTimes.scenarios.length).toBeGreaterThan(0);
    expect(result.changeKey).toMatch(/^[0-9a-f]{8}-\d+\+[0-9a-f]{8}-\d+$/);
    expect(result.project?.matrixCells).toHaveLength(result.dataset.travelTimes.scenarios.length);
    expect(result.project?.runs.map((run) => run.vehicleIndex)).toEqual([0, 1]);
  });

  it("reports a format v1 archive as having no dataset", async () => {
    const filePath = writeZip("legacy.coypu", { "project.json": JSON.stringify({ formatVersion: 1 }) });
    const result = await readCoypuArchive(filePath);
    expect(result.kind).toBe("noDataset");
  });

  it("reports a file that is not a ZIP archive as invalid", async () => {
    const filePath = join(scratchFolder, "broken.coypu");
    writeFileSync(filePath, "this is not a zip archive");
    const result = await readCoypuArchive(filePath);
    expect(result.kind).toBe("invalid");
  });

  it("reports malformed JSON and schema mismatches as invalid with a message", async () => {
    const malformed = await readCoypuArchive(writeZip("malformed.coypu", { "karto/dataset.json": "{not json" }));
    expect(malformed.kind).toBe("invalid");
    const mismatch = await readCoypuArchive(writeZip("mismatch.coypu", { "karto/dataset.json": JSON.stringify({ schemaVersion: 1 }) }));
    expect(mismatch.kind).toBe("invalid");
    if (mismatch.kind === "invalid") expect(mismatch.message).toContain("schema");
  });

  it("derives the change key from the central directory without reading the entry", async () => {
    const probe = await probeArchive(fixturePath);
    const result = await readCoypuArchive(fixturePath);
    expect(probe.hasDataset).toBe(true);
    expect(probe.changeKey).toBe(result.changeKey);
  });
});
