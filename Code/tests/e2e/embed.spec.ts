// End to end tests of the Elementor snippet inside a hostile WordPress like page: isolation, offline operation and re-mounting
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { startHost } from "./hostProcess.ts";
import type { RunningHost } from "./hostProcess.ts";

let host: RunningHost;
let snippets: string[] = [];

const hostileCss = "body{font-family:Georgia,serif;color:#c00;line-height:2.4}*{box-sizing:content-box}div{border:3px solid green;padding:6px}button{background:#f0f;padding:20px}svg{display:none}canvas{display:none}input{font-size:30px}";

test.beforeAll(async ({ request }) => {
  host = await startHost();
  snippets = [];
  for (const [name, heightCss] of [["embedA", "560px"], ["embedB", "480px"]]) {
    const response = await request.post(`${host.baseUrl}/api/export/html`, { data: { name, heightCss, controls: name === "embedA" ? "full" : "fixed" }, headers: { Origin: host.baseUrl } });
    const result = (await response.json()) as { files: Array<{ filePath: string }> };
    snippets.push(readFileSync(result.files[0]?.filePath ?? "", "utf8"));
  }
});

test.afterAll(async () => {
  await host.stop();
});

test("renders two isolated maps on a hostile page without any network request", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/*", async (route) => {
    requests.push(route.request().url());
    if (route.request().url() === "https://wordpress.example/page/") {
      await route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta charset="utf-8"><style>${hostileCss}</style></head><body><h1>Elementor page</h1>${snippets[0]}<p>Text between widgets</p>${snippets[1]}</body></html>` });
    } else {
      await route.abort();
    }
  });
  await page.setViewportSize({ width: 1300, height: 1400 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("https://wordpress.example/page/");
  const maps = page.locator(".coypuKarto");
  await expect(maps).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    const map = maps.nth(index);
    await expect(map.locator(".kartoOverlay text").first()).toBeVisible({ timeout: 20000 });
    const canvasDisplay = await map.locator("canvas").evaluate((element) => getComputedStyle(element).display);
    expect(canvasDisplay).toBe("block");
    const borderWidth = await map.locator(".kartoEmbedMap").evaluate((element) => getComputedStyle(element).borderTopWidth);
    expect(borderWidth).toBe("0px");
    const fontFamily = await map.locator(".kartoEmbed").evaluate((element) => getComputedStyle(element).fontFamily);
    expect(fontFamily).toContain("Bahnschrift");
  }
  await expect(maps.nth(0).locator(".kartoPanel")).toHaveCount(1);
  await expect(maps.nth(1).locator(".kartoPanel")).toHaveCount(0);
  expect(requests).toEqual(["https://wordpress.example/page/"]);
  expect(errors).toEqual([]);
});

test("does not mount twice when the editor re-runs the script", async ({ page }) => {
  await page.route("https://wordpress.example/again/", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta charset="utf-8"></head><body>${snippets[0]}</body></html>` }));
  await page.goto("https://wordpress.example/again/");
  const map = page.locator(".coypuKarto");
  await expect(map.locator(".kartoOverlay text").first()).toBeVisible({ timeout: 20000 });
  await page.evaluate(async () => {
    const id = document.querySelector(".coypuKarto")?.id ?? "";
    await (window as unknown as { coypuKartoEmbed: { mount: (instanceId: string) => Promise<void> } }).coypuKartoEmbed.mount(id);
  });
  await expect(map.locator(".kartoEmbed")).toHaveCount(1);
});

test("shows the inspection card inside the embedded map", async ({ page }) => {
  await page.route("https://wordpress.example/hover/", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0">${snippets[0]}</body></html>` }));
  await page.setViewportSize({ width: 1300, height: 700 });
  await page.goto("https://wordpress.example/hover/");
  const map = page.locator(".coypuKarto");
  await expect(map.locator(".kartoOverlay text").first()).toBeVisible({ timeout: 20000 });
  const box = await map.locator('circle[data-station="st:prahaHlN"]').boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
  await expect(map.locator(".kartoHover.isVisible")).toContainText("Praha hl. n.");
});
