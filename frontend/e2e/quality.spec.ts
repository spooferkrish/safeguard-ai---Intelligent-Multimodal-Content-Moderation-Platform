import { expect, test } from "@playwright/test";
import { testTLS } from "./environment";

const api = process.env.E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";

test("language and context controls send bounded untrusted metadata", async ({
  page,
}) => {
  const bodies: unknown[] = [];
  await page.route(api + "/moderation/text", async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ status: 503, json: { detail: "azure_unavailable" } });
  });
  await page.goto("/live/moderation/text");
  await page.getByLabel("Content to analyze").fill("Explicit browser input");
  await page.getByLabel("Content language", { exact: true }).selectOption("si");
  await page
    .getByLabel("Context for the reviewer (optional)")
    .fill("Quoted for a report");
  await page.getByRole("button", { name: "Analyze text", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  expect(bodies).toEqual([
    {
      text: "Explicit browser input",
      language: "si",
      context: "Quoted for a report",
    },
  ]);
  await page.getByRole("button", { name: "Clear text", exact: true }).click();
  await expect(
    page.getByLabel("Content language", { exact: true }),
  ).toHaveValue("en");
  await expect(
    page.getByLabel("Context for the reviewer (optional)"),
  ).toHaveValue("");
});

test.describe("custom policies", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });
  test("publishes immutable custom phrase rules through the real API", async ({
    page,
    context,
  }) => {
    await page.goto("/live/admin/policies");
    await page.getByLabel("Version name").fill("phase8-browser-rules");
    await page
      .getByRole("button", { name: "Add phrase rule", exact: true })
      .click();
    await page
      .getByLabel("Phrase 1", { exact: true })
      .fill("browser reserved phrase");
    await page
      .getByLabel("Action for phrase 1", { exact: true })
      .selectOption("blocked");
    await page
      .getByRole("button", { name: "Add phrase rule", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Remove phrase 2", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publish and activate", exact: true })
      .click();
    await expect(
      page.getByText("Published and activated phase8-browser-rules.", {
        exact: true,
      }),
    ).toBeVisible();
    const policies = await (
      await context.request.get(api + "/admin/policies")
    ).json();
    expect(
      policies.find(
        (p: { version: string }) => p.version === "phase8-browser-rules",
      ).blocklist,
    ).toEqual([{ phrase: "browser reserved phrase", action: "blocked" }]);
  });
});

test.describe("structured feedback", () => {
  test.use({ storageState: "playwright/.auth/moderator.json" });
  test("reviews language signals and persists owner-visible feedback", async ({
    page,
    browser,
  }) => {
    await page.goto("/live/reviews/9");
    await expect(
      page.getByText("Language: Sinhala.", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByText("A matching submission exists", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Context supplied by the submitter" }),
    ).toBeVisible();
    await page.getByLabel("Language issue", { exact: true }).check();
    await page
      .getByLabel("Review comments")
      .fill("Explicit browser feedback; fluent review needed.");
    await page
      .getByRole("button", { name: "Approve submission", exact: true })
      .click();
    await expect(
      page.getByText("Feedback: Language issue", { exact: true }),
    ).toBeVisible();
    const owner = await browser.newContext({
      ...testTLS,
      storageState: "playwright/.auth/member.json",
    });
    try {
      const response = await owner.request.get(api + "/submissions/9");
      const row = await response.json();
      expect(row.status).toBe("approved");
      expect(row.decisions[0].decision).toBe("review");
      expect(row.review_actions[0].feedback).toEqual(["language_issue"]);
    } finally {
      await owner.close();
    }
  });
});

for (const width of [1440, 768, 390]) {
  test(`safety controls fit ${width}px with keyboard labels and security headers`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const response = await page.goto("/live/moderation/text");
    expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
    expect(response?.headers()["x-frame-options"]).toBe("DENY");
    await page.getByLabel("Content language", { exact: true }).focus();
    await expect(
      page.getByLabel("Content language", { exact: true }),
    ).toBeFocused();
    await expect(
      page.getByText("Language accuracy has not been established.", {
        exact: false,
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/phase8-text-${width}.png`,
      fullPage: true,
    });
  });
}
