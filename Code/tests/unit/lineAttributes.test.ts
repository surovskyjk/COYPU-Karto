// Line attribute and file registry tests: stored JSON, reconciliation of dates, catalog integration and compiled flags
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DataCatalog } from "../../src/host/dataCatalog.ts";
import { fileRegistryPath, readFileRegistry, reconcileRegistry, writeFileRegistry } from "../../src/host/fileRegistry.ts";
import { lineAttributesPath, readLineAttributes, serializeLineAttributes, updateLineAttributes } from "../../src/host/lineAttributes.ts";
import { compileNetwork } from "../../src/host/compiler.ts";
import { writeSyntheticNetwork } from "../../tools/makeSyntheticNetwork.ts";
import { loadSyntheticSources, testSettings } from "./helpers.ts";

const sources = await loadSyntheticSources();

// Fresh empty folder below the system temporary folder
function freshFolder(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

describe("line attributes file", () => {
  it("reads a missing file as no attributes and a broken file as an error", () => {
    const folder = freshFolder("kartoAttributes");
    expect(readLineAttributes(folder)).toEqual({ attributes: {}, error: "" });
    mkdirSync(join(folder, "_karto"));
    writeFileSync(lineAttributesPath(folder), "{\"version\":1,\"lines\":{\"x\":{\"electrified\":\"yes\"}}}", "utf8");
    const broken = readLineAttributes(folder);
    expect(broken.attributes).toEqual({});
    expect(broken.error).toContain("lineAttributes.json");
    expect(() => updateLineAttributes(folder, "x", { electrified: true })).toThrow();
  });

  it("writes sorted stable JSON without default entries and merges updates", () => {
    const folder = freshFolder("kartoAttributes");
    updateLineAttributes(folder, "b/line200", { electrified: true });
    updateLineAttributes(folder, "a/line100", { narrowGauge: true });
    updateLineAttributes(folder, "b/line200", { narrowGauge: true });
    updateLineAttributes(folder, "c/line300", { electrified: false });
    const text = readFileSync(lineAttributesPath(folder), "utf8");
    expect(Object.keys((JSON.parse(text) as { lines: Record<string, unknown> }).lines)).toEqual(["a/line100", "b/line200"]);
    expect(readLineAttributes(folder).attributes["b/line200"]).toEqual({ electrified: true, narrowGauge: true });
    expect(serializeLineAttributes(readLineAttributes(folder).attributes)).toBe(text);
    expect(existsSync(`${lineAttributesPath(folder)}.tmp`)).toBe(false);
  });
});

describe("file registry", () => {
  const day = 24 * 3600 * 1000;
  const now = Date.UTC(2026, 9, 22, 12, 0, 0);

  it("uses a plausible creation time for new files and the scan time otherwise", () => {
    const registry = reconcileRegistry({}, [{ fileName: "a.coypu", changeKey: "k1", birthtimeMs: now - 3 * day }, { fileName: "b.coypu", changeKey: "k2", birthtimeMs: 0 }], now);
    expect(registry["a.coypu"]?.firstSeenAt).toBe("2026-10-19T12:00:00Z");
    expect(registry["b.coypu"]?.firstSeenAt).toBe("2026-10-22T12:00:00Z");
    expect(registry["a.coypu"]?.contentChangedAt).toBe(registry["a.coypu"]?.firstSeenAt);
  });

  it("keeps the first seen date, dates dataset changes and drops removed files", () => {
    const first = reconcileRegistry({}, [{ fileName: "a.coypu", changeKey: "k1", birthtimeMs: now - day }, { fileName: "gone.coypu", changeKey: "k9", birthtimeMs: now - day }], now - day / 2);
    const second = reconcileRegistry(first, [{ fileName: "a.coypu", changeKey: "k2", birthtimeMs: now }], now);
    expect(second["a.coypu"]?.firstSeenAt).toBe(first["a.coypu"]?.firstSeenAt);
    expect(second["a.coypu"]?.contentChangedAt).toBe("2026-10-22T12:00:00Z");
    expect(second["gone.coypu"]).toBeUndefined();
    expect(reconcileRegistry(second, [{ fileName: "a.coypu", changeKey: "k2", birthtimeMs: now }], now + day)).toEqual(second);
  });

  it("writes the registry only when it changed", () => {
    const folder = freshFolder("kartoRegistry");
    const registry = reconcileRegistry({}, [{ fileName: "a.coypu", changeKey: "k1", birthtimeMs: now }], now);
    expect(writeFileRegistry(folder, registry)).toBe(true);
    expect(writeFileRegistry(folder, registry)).toBe(false);
    expect(readFileRegistry(folder)).toEqual(registry);
  });
});

describe("data catalog with attributes and registry", () => {
  it("fills the table rows with file dates, sizes and attributes and recompiles the flags", async () => {
    const folder = freshFolder("kartoCatalog");
    writeSyntheticNetwork(folder);
    const catalog = new DataCatalog(folder, join(freshFolder("kartoCache"), "cache"));
    const first = await catalog.scan();
    const registryText = readFileSync(fileRegistryPath(folder), "utf8");
    const row = first.reports.find((report) => report.lineNumber === "010");
    expect(row?.addedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(row?.fileSizeBytes).toBe(statSync(join(folder, row?.fileName ?? "")).size);
    expect(row?.stopCounts.os).toBeGreaterThan(0);
    expect(row?.electrified).toBe(false);
    const before = await catalog.network("EPSG:5514", testSettings);
    const second = await catalog.scan();
    expect(second.signature).toBe(first.signature);
    expect(readFileSync(fileRegistryPath(folder), "utf8")).toBe(registryText);
    const updated = await catalog.setLineAttributes(row?.lineId ?? "", { electrified: true });
    expect(updated.reports.find((report) => report.lineNumber === "010")?.electrified).toBe(true);
    const after = await catalog.network("EPSG:5514", testSettings);
    expect(after.lines.find((line) => line.lineNumber === "010")?.electrified).toBe(true);
    expect(after.contentHash).not.toBe(before.contentHash);
    await expect(catalog.setLineAttributes("unknownLine", { electrified: true })).rejects.toThrow();
  });

  it("merges attributes onto compiled lines by line id", () => {
    const lineId = sources[0]?.fileName.replace(/\.coypu$/, "") ?? "";
    const network = compileNetwork({ sources, reports: [], crsCode: "EPSG:5514", settings: testSettings, overrides: { aliases: {} }, lineAttributes: { [lineId]: { electrified: true, narrowGauge: true } } });
    const flagged = network.lines.filter((line) => line.electrified || line.narrowGauge);
    expect(flagged.map((line) => line.lineId)).toEqual([lineId]);
  });
});
