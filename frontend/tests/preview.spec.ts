import { writeFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { PNG } from "pngjs";
import gifenc from "gifenc";
const { GIFEncoder, quantize, applyPalette } = gifenc;

test("capture the README walkthrough", async ({ page }) => {
  test.skip(!process.env.CAPTURE_DEMO, "Run with CAPTURE_DEMO=1 to refresh documentation");
  await page.route("**/api/live/**", (route) => route.fulfill({ status: 502, json: {} }));
  await page.setViewportSize({ width: 1320, height: 1090 });
  const gif = GIFEncoder();
  async function capture(name?: string, delay = 2200) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
    });
    const frame = await page.screenshot({ animations: "disabled" });
    if (name) writeFileSync("../docs/" + name + ".png", frame);
    const { width, height, data } = PNG.sync.read(frame);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay });
  }
  await page.goto("/");
  await expect(page.locator(".district-shape")).toHaveCount(30);
  await expect(page.locator(".notes")).toContainText("District");
  await capture("map", 2700);
  await page.getByRole("button", { name: "vs trend" }).click();
  await page.mouse.move(0, 0);
  await capture(undefined, 1700);
  await page.getByRole("searchbox").fill("Cuttack");
  await capture(undefined, 1200);
  await page.locator(".index-list a").first().click();
  await expect(page.locator("#err-h")).toBeVisible();
  await expect(page.locator(".chart svg").first()).toBeVisible();
  await page.mouse.move(0, 0);
  await capture("district", 3200);
  await page.locator(".district-detail").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top - 285));
  await capture(undefined, 2400);
  await page.getByRole("navigation").getByRole("link", { name: "How it works" }).click();
  await expect(page.locator(".results tbody tr")).toHaveCount(5);
  await capture("evaluation", 3400);
  gif.finish();
  writeFileSync("../docs/demo.gif", gif.bytes());
});
