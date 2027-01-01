// End to end tests of the COYPU travel times: MM:SS labels on the rounding step, the travel times tab, the classical simulation, highest speeds, the travel time between two stations, the country view and basemap layers
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { startHost } from "./hostProcess.ts";
import type { RunningHost } from "./hostProcess.ts";

let host: RunningHost;

test.beforeAll(async () => {
  host = await startHost();
});

test.afterAll(async () => {
  await host.stop();
});

// Open the studio and wait until labels were placed
async function openStudio(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${host.baseUrl}/studio/`);
  await expect(page.locator(".kartoOverlay text").first()).toBeVisible({ timeout: 20000 });
}

// Zoom the map to line 092 through the search box
async function zoomToFixture(page: Page): Promise<void> {
  await page.fill(".studioHeaderRight input[type=search]", "92");
  await page.keyboard.press("Enter");
  await expect(page.locator(".kartoLod")).toContainText("3", { timeout: 10000 });
}

// Measure an overlay element, again if a label redraw replaced it in the meantime and it has no box
async function measureBox(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  let measured: Awaited<ReturnType<Locator["boundingBox"]>> = null;
  await expect.poll(async () => (measured = await locator.boundingBox()), { timeout: 10000 }).not.toBeNull();
  return measured as unknown as { x: number; y: number; width: number; height: number };
}

test("labels scheduled and theoretical times as MM:SS like COYPU", async ({ page }) => {
  await openStudio(page);
  await zoomToFixture(page);
  await expect(page.locator(".kartoOverlay text", { hasText: "03:30" })).toHaveCount(1, { timeout: 10000 });
  const scheduled = (await page.locator(".kartoOverlay text").allTextContents()).filter((text) => /^\d{2,}:\d{2}$/.test(text));
  for (const text of scheduled) expect(Number(text.slice(-2)) % 30).toBe(0);
  await page.getByRole("radio", { name: "Teoretická (T_raw-th)", exact: true }).click();
  await expect(page.locator(".kartoOverlay text", { hasText: "03:25" })).toHaveCount(1, { timeout: 10000 });
  const times = (await page.locator(".kartoOverlay text").allTextContents()).filter((text) => /\d:\d/.test(text));
  expect(times.length).toBeGreaterThan(3);
  for (const text of times) expect(text).toMatch(/^\d{2,}:\d{2}$/);
  await expect(page.locator(".kartoLegend")).toContainText("[mm:ss]");
});

test("zooms out from one line to the whole of Czechia with the level of detail following", async ({ page }) => {
  await openStudio(page);
  await zoomToFixture(page);
  await page.getByRole("button", { name: "Celé Česko" }).click();
  await expect(page.locator(".kartoLod")).toContainText("1", { timeout: 10000 });
  await expect(page.locator(".kartoLegend")).toContainText("Řeky");
  await expect(page.locator(".kartoLegend")).toContainText("Dálnice");
  await expect(page.locator(".kartoLegend")).not.toContainText("Hranice obcí");
  await page.getByRole("button", { name: "Oddálit" }).click();
  await expect(page.locator(".kartoScaleBar")).toContainText(/1 : [2-9]\s?\d{3}\s?\d{3}/);
});

test("shows the municipal borders at LOD 3 and lets the user switch basemap layers off", async ({ page }) => {
  await openStudio(page);
  await zoomToFixture(page);
  await expect(page.locator(".kartoLegend")).toContainText("Hranice obcí");
  await page.locator("input[data-layer=municipalities]").uncheck();
  await page.locator("input[data-layer=rivers]").uncheck();
  await expect(page.locator(".kartoLegend")).not.toContainText("Hranice obcí");
  await expect(page.locator(".kartoLegend")).not.toContainText("Řeky");
  await page.locator("input[data-layer=municipalities]").check();
  await page.locator("input[data-layer=rivers]").check();
});

test("lists the scenario matrix and the classical simulation of a line with the COYPU values", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("tab", { name: "Jízdní doby" }).click();
  await page.getByLabel("Trať", { exact: true }).selectOption({ label: "092 · Kralupy nad Vltavou – Neratovice" });
  const cell = page.locator('.studioMatrixCell[data-tier="150"][data-vehicle="1"][data-pattern="Os"]');
  await expect(cell).toHaveText("16:57");
  await cell.click();
  await expect(page.locator(".studioLegs tr.isTotal")).toContainText("14:57");
  await expect(page.locator(".studioLegs")).toContainText("03:30");
  await expect(page.locator(".studioLegs thead")).toContainText("Pobyt dle JŘ [s]");
  await expect(page.locator(".studioLegs thead")).toContainText("Max. rychlost [km/h]");
  await expect(page.locator('.studioMatrixCell[data-tier="K"]').first()).toHaveText("není homologováno");
  const downloadPromise = page.waitForEvent("download");
  await page.click("button[data-action=exportMatrixCsv]");
  const csv = readFileSync(await (await downloadPromise).path(), "utf8");
  expect(csv.split("\n")[1]).toBe("100|v0|Os|forward,100,0,DMU BR 650 (CD 840),Os,forward,Neratovice → Kralupy nad Vltavou,ok,1180.6,1057.5,937.5,120.0,1170.0,s001,s002,0.376,5.038,4.662,217.1,240.0,30.0");
  await page.getByRole("radio", { name: "Klasická simulace (Statistika trati)", exact: true }).click();
  await expect(page.locator(".studioCards")).toContainText("19:19");
  await expect(page.locator(".studioCards")).toContainText("17:16");
  await expect(page.locator(".studioCards")).toContainText("18:30");
});

test("draws the classical simulation on the map in the direction it was run", async ({ page }) => {
  await openStudio(page);
  await zoomToFixture(page);
  await page.getByRole("radio", { name: "Klasická simulace", exact: true }).click();
  await expect(page.locator(".kartoHint", { hasText: "Klasickou simulaci obsahuje 1 z 20 tratí" })).toBeVisible();
  await page.getByRole("radio", { name: "Teoretická (T_raw-th)", exact: true }).click();
  await expect(page.locator(".kartoOverlay text", { hasText: "03:52" })).toHaveCount(1, { timeout: 10000 });
  await expect(page.locator(".kartoLegend")).toContainText("klasická simulace COYPU");
});

test("shows the highest simulated speed of a section in the inspection card", async ({ page }) => {
  await openStudio(page);
  await zoomToFixture(page);
  const hoverLabel = async (text: string) => {
    const box = await page.locator(".kartoOverlay text", { hasText: text }).first().boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(0, 0);
    await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
    return page.locator(".kartoHover.isVisible");
  };
  await expect(page.locator(".kartoOverlay text", { hasText: "03:30" })).toHaveCount(1, { timeout: 10000 });
  await expect(await hoverLabel("03:30")).toContainText("Max. dosažená rychlost145 km/h");
  await page.getByRole("radio", { name: "Klasická simulace", exact: true }).click();
  await page.getByRole("radio", { name: "Teoretická (T_raw-th)", exact: true }).click();
  await expect(page.locator(".kartoOverlay text", { hasText: "03:52" })).toHaveCount(1, { timeout: 10000 });
  const card = await hoverLabel("03:52");
  await expect(card).toContainText("Úžice → Chvatěruby");
  await expect(card).toContainText("Max. dosažená rychlost111 km/h");
});

test("finds the travel time between two stations typed or picked on the map", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Jízdní doba mezi stanicemi" }).click();
  const panel = page.locator(".kartoRoute");
  await expect(panel).toContainText("Klikněte v mapě");
  const pick = async (field: "from" | "to", name: string) => {
    await page.locator(`input[data-route=${field}]`).fill(name);
    await page.locator(`input[data-route=${field}]`).dispatchEvent("change");
  };
  await pick("from", "Neratovice");
  await pick("to", "Kralupy nad Vltavou");
  await expect(panel.locator(".kartoRouteTime")).toHaveText("18:00");
  await expect(panel.locator(".kartoRouteRides li")).toHaveCount(1);
  await expect(panel.locator(".kartoRouteRides")).toContainText("092");
  await expect(panel.locator(".kartoRouteRides")).toContainText("max. 145 km/h");
  await page.getByRole("button", { name: "Prohodit stanice" }).click();
  await expect(page.locator("input[data-route=from]")).toHaveValue("Kralupy nad Vltavou");
  await expect(panel.locator(".kartoRouteTime")).toHaveText("18:00");
  await page.getByRole("radio", { name: "Teoretická (T_raw-th)", exact: true }).click();
  await expect(panel.locator(".kartoRouteMetric")).toContainText("T_raw-th");
  await pick("to", "Nonexistent");
  await expect(panel).toContainText("se nepodařilo najít");
  await pick("from", "");
  await pick("to", "");
  const marker = page.locator('circle[data-station="st:prahaHlN"]');
  const box = await measureBox(marker);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator("input[data-route=from]")).toHaveValue("Praha hl. n.");
  await page.locator(".kartoMap").focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});
