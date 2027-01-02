// End to end tests of the studio: map, LOD, hover inspector, search, metric toggle, composite view per line category, choices limited to the data and lines overview
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { kartoVersion } from "../../src/host/version.ts";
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

test("renders the network overview at LOD 1 with travel times and hubs", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openStudio(page);
  await expect(page.locator(".kartoLod")).toContainText("1");
  await expect(page.locator(".kartoOverlay text", { hasText: "Praha hl. n." })).toHaveCount(1);
  expect(await page.locator(".kartoOverlay text").count()).toBeGreaterThan(30);
  await expect(page.locator(".kartoLegend")).toContainText("jízdní doba ve směru šipky");
  expect(errors).toEqual([]);
});

test("shows the inspection card when hovering a station", async ({ page }) => {
  await openStudio(page);
  const marker = page.locator('circle[data-station="st:prahaHlN"]');
  const box = await marker.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
  const card = page.locator(".kartoHover.isVisible");
  await expect(card).toContainText("Praha hl. n.");
  await expect(card).toContainText("011");
  await expect(card).toContainText("obyv.");
  await expect(card.locator(".kartoBadge.isActive").first()).toBeVisible();
});

test("searches a line number and zooms to it", async ({ page }) => {
  await openStudio(page);
  await page.fill(".studioHeaderRight input[type=search]", "92");
  await expect(page.locator(".kartoSearchResult").first()).toContainText("092");
  await page.keyboard.press("Enter");
  await expect(page.locator(".kartoLod")).toContainText("3", { timeout: 10000 });
  await expect(page.locator(".kartoOverlay text", { hasText: "Chlumín" })).toHaveCount(1, { timeout: 10000 });
});

test("switches to theoretical times shown as mm:ss and to the composite view", async ({ page }) => {
  await openStudio(page);
  await page.click("text=Teoretická (T_raw-th)");
  await expect(page.locator(".kartoOverlay text").filter({ hasText: /^\d+:\d{2}$/ }).first()).toBeVisible({ timeout: 10000 });
  await page.click("text=Podle kategorie tratí");
  await expect(page.locator(".kartoLegend")).toContainText("Celostátní:");
  await expect(page.locator(".kartoLegend")).toContainText("Regionální:");
});

test("lists every data file with its state", async ({ page }) => {
  await openStudio(page);
  await page.click(".studioTab >> text=Tratě");
  await expect(page.locator(".studioTable tbody tr")).toHaveCount(20);
  await expect(page.locator(".studioState.isOk").first()).toContainText("v pořádku");
});

test("offers only the vehicles, stopping patterns and speed profiles the data contains", async ({ page }) => {
  await openStudio(page);
  const side = page.locator(".studioSide");
  const tierSelect = side.getByLabel("Rychlostní profil");
  const tiers = await tierSelect.locator("option").evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  expect(tiers).toContain("150");
  expect(tiers).not.toContain("K");
  await expect(side.locator(".kartoHint", { hasText: "Výsledky pro tuto volbu" })).toHaveCount(0);
  await side.getByRole("radio", { name: "Expres 230", exact: true }).click();
  await side.getByRole("radio", { name: "Sp", exact: true }).click();
  await expect(side.locator(".kartoHint", { hasText: /Výsledky pro tuto volbu má \d+ z 20 tratí s daty/ })).toBeVisible();
});

test("assigns and filters TEN-T, national, regional and user-defined lines separately", async ({ page }) => {
  await openStudio(page);
  const side = page.locator(".studioSide");
  await side.getByRole("radio", { name: "Podle kategorie tratí" }).click();
  await expect(side.locator(".kartoGroup[data-category]")).toHaveCount(4);
  await expect(side.locator('.kartoGroup[data-category="tent"] .kartoGroupTitle')).toHaveText("Tratě TEN-T");
  await expect(side.locator('.kartoGroup[data-category="custom:Příměstská"] .kartoGroupTitle')).toHaveText("Příměstská");
  await expect(page.locator(".kartoLegend")).toContainText("TEN-T:");
  await expect(page.locator(".kartoLegend")).toContainText("Příměstská:");
  await side.getByLabel("Barvy tratí").selectOption("category");
  await expect(page.locator(".kartoLegend")).toContainText("Tratě TEN-T");
  await side.locator('input[data-category="tent"]').uncheck();
  await expect(page.locator(".kartoLegend")).not.toContainText("Tratě TEN-T");
  await side.locator('input[data-category="tent"]').check();
  await expect(page.locator(".kartoLegend")).toContainText("Tratě TEN-T");
});

test("keeps every control of the header inside a narrow window, as at 200 % scaling", async ({ page }) => {
  await openStudio(page);
  for (const width of [1280, 1100, 960, 800]) {
    await page.setViewportSize({ width, height: 540 });
    const outside = await page.evaluate(() => {
      const header = (document.querySelector(".studioHeader") as HTMLElement).getBoundingClientRect();
      return Array.from(document.querySelectorAll(".studioHeader button, .studioHeader select, .studioHeader input")).filter((control) => {
        const box = control.getBoundingClientRect();
        return box.left < 0 || box.right > window.innerWidth || box.bottom > header.bottom;
      }).length;
    });
    expect(outside, `${width} px`).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("shows the version with its development label and the About window only on request", async ({ page }) => {
  await openStudio(page);
  const about = page.getByRole("dialog", { name: "O aplikaci" });
  await expect(about).toBeHidden();
  const version = page.getByRole("button", { name: `${kartoVersion} · Ve vývoji` });
  await page.setViewportSize({ width: 960, height: 540 });
  await version.click();
  await expect(about).toContainText(`Verze ${kartoVersion}`);
  await expect(about).toContainText("Ve vývoji. COYPU Karto je stále ve vývoji. Funkce, soubory i výsledky se mohou změnit. Výsledky musí před použitím zkontrolovat kvalifikovaná osoba.");
  const box = await about.boundingBox();
  expect(box?.y).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(540);
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
  await expect(version).toBeFocused();
});
