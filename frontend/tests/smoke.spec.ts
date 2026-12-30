import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      throw new Error("Browser policy blocked " + event.effectiveDirective);
    });
  });
  // Keep optional external services out of the deterministic smoke suite.
  await page.route("**/api/live/**", (route) => route.fulfill({ status: 502, json: { detail: "Unavailable" } }));
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("map, sorting, bilingual search and a keyboard deep link", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Odisha rice outlook" })).toBeVisible();
  const map = page.locator(".district-shape");
  await expect(map).toHaveCount(30);
  await page.getByRole("button", { name: "Jul", exact: true }).click();
  await expect(page.locator(".summary")).toContainText("Trend");
  await page.getByRole("button", { name: "vs trend" }).click();
  await expect(page.getByText("Near trend")).toBeVisible();
  await page.getByRole("button", { name: "Show table" }).click();
  await expect(page.getByRole("row")).toHaveCount(31);
  await page.getByRole("button", { name: "District", exact: true }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Angul");
  await page.getByRole("button", { name: "Show chart" }).click();
  await page.keyboard.press("/");
  const input = page.getByRole("searchbox");
  await expect(input).toBeFocused();
  await input.fill("କଟକ");
  await expect(page.locator(".index-list a")).toHaveCount(1);
  await input.fill("Kataka");
  await expect(page.locator(".index-list")).toContainText("Cuttack");
  await input.fill("nowhere");
  await expect(page.getByText("No matching district.")).toBeVisible();
  const cuttack = page.locator(".map-wrap").getByRole("link", { name: /^Cuttack/ });
  await cuttack.focus();
  await cuttack.press("Enter");
  await expect(page).toHaveURL(/district\/cuttack\?season=\d+&lead=Jul/);
  await expect(page.getByRole("heading", { name: "Cuttack", exact: true })).toBeVisible();
  await expect(page.locator(".hero-value")).toContainText("t/ha");
  await expect(page.locator("#err-h")).toBeVisible();
  await expect(page.getByText("Weather temporarily unavailable.", { exact: false })).toBeVisible();
  await page.locator(".back-crumb").click();
  await expect(page.getByRole("button", { name: "Jul", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("missing intervals, crop selector, and weather fallback retain their meaning", async ({ page }) => {
  let tries = 0;
  await page.route("**/api/live/weather/*", (route) => {
    if (++tries === 1) return route.fulfill({ status: 502, json: {} });
    return route.fulfill({
      json: { provider: "met-no", stale: true, fetched_at: "2026-12-05T10:00:00Z", days: [{ date: "2026-12-05", rain_mm: 5 }] },
    });
  });
  await page.route("**/error-analysis?*", (route) =>
    route.fulfill({
      json: { worst_misses: [null, false, true].map((v, i) => ({ year: 2011 + i, within_80_percent: v })) },
    }),
  );
  await page.goto("/district/cuttack");
  await expect(page.locator('[aria-labelledby="err-h"] tbody td:last-child')).toHaveText(["N/A", "No", "Yes"]);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText(/Showing saved weather/)).toContainText("IST");
  await expect(page.getByRole("link", { name: "MET Norway" })).toBeVisible();
  await expect(page.getByText(/05:30 IST/)).toBeVisible();
  await expect(page.getByText("5.0 mm")).toBeVisible();
  const crop = page.getByRole("figure", { name: "Official crop yields" });
  await crop.getByRole("combobox", { name: "Crop", exact: true }).selectOption("Maize");
  await crop.getByRole("button", { name: "Show table" }).click();
  await expect(crop.locator("tbody tr").first()).toBeVisible();
});

test("Odia persists across routes and reloads, including tables and theme", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to Odia" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "or");
  await expect(page.locator("h1")).toContainText("ଓଡ଼ିଶା");
  await page.getByRole("searchbox").fill("Cuttack");
  await page.locator(".index-list a").first().click();
  await expect(page.locator("h1")).toHaveText("କଟକ");
  await expect(page.locator("#err-h")).toContainText("ତ୍ରୁଟି");
  await page.locator(".tools button").last().click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("h1")).toHaveText("କଟକ");
  await page.getByRole("button", { name: "ସାରଣୀ" }).first().click();
  await expect(page.locator("figure").first()).toContainText("ସରକାରୀ");
  await page.getByRole("link", { name: "କାର୍ଯ୍ୟ ପ୍ରଣାଳୀ", exact: true }).first().click();
  await expect(page.locator("h1")).toContainText("ଅମଳ");
  await expect(page.locator(".results")).toContainText("ଅକ୍ଟୋବର");
  await page.getByRole("link", { name: "ପରିଚୟ" }).click();
  await expect(page.locator("h1")).toContainText("ବିଷୟରେ");
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page.locator("h1")).toHaveText("About DhanDrishti");
});

test("methodology, bad routes and invalid filters", async ({ page }) => {
  await page.goto("/methodology");
  await expect(page.locator("h1")).toHaveText("How DhanDrishti forecasts yields");
  await expect(page.locator(".results tbody tr")).toHaveCount(5);
  await expect(page.getByText(/retrospective comparison/)).toBeVisible();
  await page.goto("/district/unknown");
  await expect(page.getByRole("alert")).toContainText("Not found");
  await page.goto("/not-a-page");
  await page.getByRole("link", { name: /Go to Outlook/ }).click();
  await page.goto("/?season=1995&lead=Jan");
  await expect(page.locator(".index-list a")).toHaveCount(30);
});

for (const lang of ["en", "or"]) {
  test("phone layout stays inside the viewport in " + lang, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.addInitScript((code) => localStorage.setItem("dhandrishti-lang", code), lang);
    for (const url of ["/", "/district/cuttack", "/methodology", "/about"]) {
      await page.goto(url);
      await expect(page.locator("h1")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      await page.screenshot({
        path: test.info().outputPath((url.split("/").at(-1) || "home") + ".png"),
        fullPage: true,
      });
    }
  });
}

test("forecast, rain and satellite dates follow the selected cutoff", async ({ page }) => {
  await page.goto("/district/cuttack?season=2026&lead=Nov");
  const satellite = page.getByRole("region", { name: /Satellite vegetation/ });
  await expect(satellite).toBeVisible();
  const year = await page.getByRole("combobox", { name: "Season", exact: true }).first().inputValue();
  if (year === "2026" && (await page.getByRole("button", { name: "Nov", exact: true }).isEnabled())) {
    await expect(satellite.locator("tbody tr")).toHaveCount(3);
    await expect(satellite).toContainText("63/81");
    await page.getByRole("button", { name: "Oct", exact: true }).click();
    await expect(satellite.locator("tbody tr")).toHaveCount(1);
    await page.getByText(/Odisha reservoir storage/).click();
    await expect(page.getByText("Hirakud")).toBeVisible();
  }
  await page.getByRole("button", { name: "Jul", exact: true }).click();
  await expect(satellite).toContainText("No late-season sample");
  const rain = page.getByRole("figure", { name: /Rainfall through Jul/ });
  await rain.getByRole("button", { name: "Show table" }).click();
  await expect(rain.locator("tbody tr")).toHaveCount(2);
});
