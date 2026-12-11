import { expect, test } from "@playwright/test";
import { testTLS } from "./environment";

const api = process.env.E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";
const docs = api.replace(/\/api\/v1$/, "") + "/docs";
const apiPattern = `${api}/**`;

test("connects the browser to the real backend and SQLite", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/status");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "System status",
  );
  await expect(
    page.getByRole("heading", { name: "Connections available" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Backend service" }),
  ).toContainText("Available");
  await expect(
    page.getByRole("region", { name: "Database", exact: true }),
  ).toContainText("Available");
  await expect(
    page.getByRole("link", { name: /API reference/ }),
  ).toHaveAttribute("href", docs);
  expect((await request.get(docs)).ok()).toBe(true);
  expect(errors).toEqual([]);
});

test("recovers from a backend outage using retry", async ({ page }) => {
  await page.route(apiPattern, (route) => route.abort("connectionrefused"));
  await page.goto("/status");
  await expect(
    page.getByRole("heading", { name: "Connection needs attention" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Backend service" }),
  ).toContainText("Unavailable");
  await expect(
    page.getByRole("region", { name: "Database", exact: true }),
  ).toContainText("Not verified");

  await page.unroute(apiPattern);
  await page.getByRole("button", { name: "Retry checks" }).click();
  await expect(
    page.getByRole("heading", { name: "Connections available" }),
  ).toBeVisible();
});

test("distinguishes database failure from backend availability", async ({
  page,
}) => {
  await page.route(`${api}/ready`, (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin":
          process.env.E2E_BASE_URL ?? "http://127.0.0.1:3001",
      },
      body: JSON.stringify({ status: "not_ready", database: "unavailable" }),
    }),
  );
  await page.goto("/status");
  await expect(
    page.getByRole("heading", { name: "Connection needs attention" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Backend service" }),
  ).toContainText("Available");
  await expect(
    page.getByRole("region", { name: "Database", exact: true }),
  ).toContainText("Unavailable");
});

test("keeps pending checks visible and prevents duplicate retries", async ({
  page,
}) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(apiPattern, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/status");
    await expect(
      page.getByRole("heading", { name: "Checking connections" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Checking…" }),
    ).toBeDisabled();
  } finally {
    release();
  }
  await expect(
    page.getByRole("heading", { name: "Connections available" }),
  ).toBeVisible();
});

test("supports skip navigation and retry from the keyboard", async ({
  page,
}) => {
  await page.goto("/status");
  await expect(
    page.getByRole("heading", { name: "Connections available" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /API reference/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Retry checks" }),
  ).toBeFocused();

  const response = page.waitForResponse(`${api}/health`);
  await page.keyboard.press("Enter");
  await response;
  await expect(
    page.getByRole("heading", { name: "Connections available" }),
  ).toBeVisible();
});

for (const width of [1440, 768, 390]) {
  test(`fits the ${width}px viewport without horizontal scrolling`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/status");
    await expect(
      page.getByRole("heading", { name: "Connections available" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}

test("provides a JavaScript-disabled fallback", async ({ browser }) => {
  const context = await browser.newContext({
    ...testTLS,
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto(
      `${process.env.E2E_BASE_URL ?? "http://127.0.0.1:3001"}/status`,
    );
    await expect(
      page.getByText(/Enable JavaScript to check live connections/),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /API reference/ }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
