// End to end tests of the exports: single page vector PDF, PNG at the requested DPI and deterministic HTML
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { expect, test } from "@playwright/test";
import { startHost } from "./hostProcess.ts";
import type { RunningHost } from "./hostProcess.ts";

let host: RunningHost;

test.beforeAll(async () => {
  host = await startHost();
});

test.afterAll(async () => {
  await host.stop();
});

// A3 landscape print job in the composite view
function printJob(): Record<string, unknown> {
  return {
    paper: "A3", orientation: "landscape", customWidthMm: 500, customHeightMm: 350, marginMm: 10, crsCode: "EPSG:5514", extent: null, scaleMode: "fit", fixedScaleDenominator: 1000000, snapToNiceScale: true, lod: 0,
    scenario: { mode: "composite", uniform: { vehicleClass: "BEMU", pattern: "Os", tier: "150" }, national: { vehicleClass: "Expres", pattern: "Sp", tier: "150" }, regional: { vehicleClass: "RS1", pattern: "Os", tier: "150" }, direction: "forward", metric: "scheduled", lineOverrides: {}, hiddenLineIds: [], visibleCategories: ["national", "regional", "unspecified"] },
    display: { colorMode: "category", layers: { border: true, regions: true, districts: true, municipalities: false, rivers: true, highways: true }, locale: "cs-CZ", uncategorizedAs: "regional" },
    language: "cs", title: "", subtitle: "", author: "Test", createdDate: "2026-10-20", legendCorner: "bottomLeft", pngDpi: 150,
  };
}

test("exports a single page vector PDF with searchable text", async ({ request }) => {
  const response = await request.post(`${host.baseUrl}/api/export/pdf`, { data: printJob(), headers: { Origin: host.baseUrl }, timeout: 120000 });
  expect(response.ok()).toBe(true);
  const result = (await response.json()) as { filePath: string };
  const bytes = readFileSync(result.filePath);
  const text = bytes.toString("latin1");
  expect(text.startsWith("%PDF")).toBe(true);
  expect(text).toContain("/Count 1");
  expect(text).not.toContain("/Subtype /Image");
  expect(bytes.length).toBeGreaterThan(50000);
});

test("exports a PNG of the paper size at the requested resolution", async ({ request }) => {
  const response = await request.post(`${host.baseUrl}/api/export/png`, { data: printJob(), headers: { Origin: host.baseUrl }, timeout: 120000 });
  expect(response.ok()).toBe(true);
  const result = (await response.json()) as { filePath: string };
  const bytes = readFileSync(result.filePath);
  expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
  expect(bytes.readUInt32BE(16)).toBe(2480);
  expect(bytes.readUInt32BE(20)).toBe(1754);
});

test("exports identical HTML for an identical preset", async ({ request }) => {
  const preset = { name: "e2eMap", heightCss: "600px", controls: "full", includeDetail: true };
  const first = (await (await request.post(`${host.baseUrl}/api/export/html`, { data: preset, headers: { Origin: host.baseUrl } })).json()) as { files: Array<{ filePath: string }>; report: { totalBytes: number } };
  const hashes = first.files.map((file) => createHash("sha256").update(readFileSync(file.filePath)).digest("hex"));
  const second = (await (await request.post(`${host.baseUrl}/api/export/html`, { data: preset, headers: { Origin: host.baseUrl } })).json()) as { files: Array<{ filePath: string }> };
  expect(second.files.map((file) => createHash("sha256").update(readFileSync(file.filePath)).digest("hex"))).toEqual(hashes);
  expect(first.files.map((file) => basename(file.filePath))).toEqual(["e2eMap.elementor.html", "e2eMap.standalone.html", "e2eMap.preset.json"]);
  expect(first.report.totalBytes).toBeLessThan(1500 * 1024);
});

test("refuses requests from other origins and hosts", async ({ request }) => {
  const foreign = await request.post(`${host.baseUrl}/api/rescan`, { headers: { Origin: "https://evil.example" } });
  expect(foreign.status()).toBe(403);
  const noOrigin = await request.post(`${host.baseUrl}/api/rescan`);
  expect(noOrigin.status()).toBe(403);
});
