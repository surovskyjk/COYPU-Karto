// End to end tests of the lines table, the electrification attributes, the network view, inset printing and the network HTML export
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { startHost } from "./hostProcess.ts";
import type { RunningHost } from "./hostProcess.ts";

let host: RunningHost;

test.beforeAll(async () => {
  host = await startHost();
});

test.afterAll(async () => {
  await host.stop();
});

// Open the studio on a tab once the map labels were placed
async function openStudio(page: Page, tabName = ""): Promise<void> {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${host.baseUrl}/studio/`);
  await expect(page.locator(".kartoOverlay text").first()).toBeVisible({ timeout: 20000 });
  if (tabName) await page.getByRole("tab", { name: tabName }).click();
}

// Print job of the network view with the default insets
function networkPrintJob(): Record<string, unknown> {
  return {
    paper: "A3", orientation: "landscape", customWidthMm: 500, customHeightMm: 350, marginMm: 10, crsCode: "EPSG:5514", extent: null, scaleMode: "fit", fixedScaleDenominator: 1000000, snapToNiceScale: true, lod: 0,
    scenario: { mode: "uniform", uniform: { vehicleClass: "BEMU", pattern: "Os", tier: "150" }, national: { vehicleClass: "Expres", pattern: "Sp", tier: "150" }, regional: { vehicleClass: "RS1", pattern: "Os", tier: "150" }, direction: "forward", metric: "scheduled", lineOverrides: {}, hiddenLineIds: [], visibleCategories: ["national", "regional", "unspecified"] },
    display: { colorMode: "classic", layers: { border: true, regions: true, districts: true, municipalities: false, rivers: true, highways: true }, locale: "cs-CZ", uncategorizedAs: "regional", viewMode: "network", showTimesInNetwork: false },
    language: "cs", title: "", subtitle: "", author: "Test", createdDate: "2026-10-22", legendCorner: "bottomLeft", pngDpi: 150,
    insets: [
      { key: "praha", title: "", anchorMunicipalities: ["Praha"], bbox: null, corner: "topLeft", size: "S", enabled: true },
      { key: "ostravsko", title: "", anchorMunicipalities: ["Ostrava", "Havířov", "Karviná", "Bohumín", "Frýdek-Místek"], bbox: null, corner: "topRight", size: "M", enabled: true },
      { key: "brno", title: "", anchorMunicipalities: ["Brno"], bbox: null, corner: "bottomRight", size: "S", enabled: true },
    ],
  };
}

test("lists all lines with dates, sorts, filters and exports CSV", async ({ page }) => {
  await openStudio(page, "Tratě");
  const rows = page.locator(".studioTable.isLines tbody tr");
  await expect(rows).toHaveCount(20);
  await expect(rows.first().locator(".isDate").first()).toHaveText(/\d{1,2}\. ?\d{1,2}\. ?\d{4}/);
  await page.click("button[data-sort=length]");
  const lengths = (await page.locator(".studioTable.isLines tbody tr td:nth-child(7)").allTextContents()).map((text) => Number(text.replace(/\s/g, "").replace(",", ".")));
  expect(lengths).toEqual([...lengths].sort((left, right) => left - right));
  await page.fill(".studioToolbarSearch input", "Brno");
  await expect(rows).toHaveCount(2);
  for (const text of await rows.allTextContents()) expect(text).toContain("Brno");
  await page.fill(".studioToolbarSearch input", "");
  const downloadPromise = page.waitForEvent("download");
  await page.click("button[data-action=exportCsv]");
  const download = await downloadPromise;
  const csv = readFileSync(await download.path(), "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv.split("\r\n")[0]).toContain("Číslo;Název;Kategorie;Elektrizovaná;Úzkorozchodná");
  expect(csv.trim().split("\r\n")).toHaveLength(21);
});

test("stores the electrified flag in _karto and shows it in the network view", async ({ page }) => {
  await openStudio(page, "Tratě");
  const checkbox = page.locator("input[data-attribute=electrified][data-line=synthetic010]");
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await expect(page.locator(".studioToast")).toContainText("Atributy trati 010 uloženy");
  const stored = JSON.parse(readFileSync(join(host.dataFolder, "_karto/lineAttributes.json"), "utf8")) as { lines: Record<string, { electrified: boolean }> };
  expect(stored.lines["synthetic010"]?.electrified).toBe(true);
  const registry = JSON.parse(readFileSync(join(host.dataFolder, "_karto/fileRegistry.json"), "utf8")) as { files: Record<string, { firstSeenAt: string }> };
  expect(Object.keys(registry.files)).toHaveLength(20);
  await openStudio(page, "Tratě");
  await expect(page.locator("input[data-attribute=electrified][data-line=synthetic010]")).toBeChecked();
  await page.getByRole("tab", { name: "Mapa" }).click();
  await page.getByRole("radio", { name: "Síťová mapa" }).click();
  await expect(page.locator(".kartoLegend")).toContainText("Elektrizovaná trať");
  await expect(page.locator(".kartoLegend")).toContainText("Číslo trati");
  await expect(page.locator(".kartoLegend")).not.toContainText("jízdní doba ve směru šipky");
  const lineNumber = page.locator(".kartoOverlay text.tLineNumber", { hasText: "010" }).first();
  await expect(lineNumber).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".kartoOverlay text", { hasText: "PRAHA" })).toHaveCount(1);
  const box = await lineNumber.boundingBox();
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
  await expect(page.locator(".kartoHover.isVisible")).toContainText("elektrizovaná");
  await page.getByLabel("Zobrazit jízdní doby").check();
  await expect(page.locator(".kartoLegend")).toContainText("jízdní doba ve směru šipky");
  await page.getByRole("radio", { name: "Jízdní doby" }).click();
});

test("prints the network view with the Praha, Ostravsko and Brno insets", async ({ page, request }) => {
  const job = networkPrintJob();
  const { id } = (await (await request.post(`${host.baseUrl}/api/printJobs`, { data: job, headers: { Origin: host.baseUrl } })).json()) as { id: string };
  await page.goto(`${host.baseUrl}/print/?job=${id}`);
  await page.waitForFunction(() => (window as unknown as { kartoPrintReady?: boolean }).kartoPrintReady === true, undefined, { timeout: 60000 });
  const report = await page.evaluate(() => (window as unknown as { kartoPrintReport: { insetTitles: string[]; skippedInsets: string[] } }).kartoPrintReport);
  expect(report.insetTitles).toEqual(["Praha", "Ostravsko", "Brno"]);
  expect(report.skippedInsets).toEqual([]);
  await expect(page.locator("#printRoot svg text", { hasText: "Železniční síť Česka" })).toHaveCount(1);
  await expect(page.locator("#printRoot g.inset")).toHaveCount(3);
  const response = await request.post(`${host.baseUrl}/api/export/pdf`, { data: job, headers: { Origin: host.baseUrl }, timeout: 120000 });
  expect(response.ok()).toBe(true);
  const pdf = readFileSync(((await response.json()) as { filePath: string }).filePath).toString("latin1");
  expect(pdf).toContain("/Count 1");
});

test("exports the network view as HTML that renders on a foreign page", async ({ page, request }) => {
  const preset = { name: "networkMap", heightCss: "600px", controls: "fixed", display: { viewMode: "network", showTimesInNetwork: false } };
  const result = (await (await request.post(`${host.baseUrl}/api/export/html`, { data: preset, headers: { Origin: host.baseUrl } })).json()) as { files: Array<{ filePath: string }> };
  const snippet = readFileSync(result.files[0]?.filePath ?? "", "utf8");
  await page.route("https://wordpress.example/network/", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta charset="utf-8"><style>svg{display:none}</style></head><body>${snippet}</body></html>` }));
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.goto("https://wordpress.example/network/");
  const map = page.locator(".coypuKarto");
  await expect(map.locator(".kartoOverlay text.tLineNumber").first()).toBeVisible({ timeout: 20000 });
  await expect(map.locator(".kartoLegend")).toContainText("Hlavní trať");
  await expect(map.locator(".kartoLegend")).not.toContainText("jízdní doba");
});
