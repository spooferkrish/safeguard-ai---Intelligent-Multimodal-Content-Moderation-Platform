import { expect, test, type Page } from "@playwright/test";

const original = "Your service is idiotic. Fix the delay.";
const candidate = "Please address the service delay.";
const scores = { hate: 0, violence: 0, "self-harm": 0, sexual: 0 };

// Explicit browser-only API doubles. Runtime always uses the actual backend.
async function mockLive(page: Page, mode = "validated") {
  const state = {
    submission_id: 55,
    submission_status: "review",
    original_text: original,
    original_scores: { ...scores, hate: 4 },
    latest: null as null | Record<string, unknown>,
    eligible: true,
    eligibility_reason: null as string | null,
    attempts_remaining: 3,
    configured: true,
    can_request: true,
    can_decide: false,
  };
  const decisions: string[] = [];
  const keys: string[] = [];
  await page.route("**/api/v1/submissions/55", (route) =>
    route.fulfill({
      json: {
        id: 55,
        user_id: 3,
        content_type: "text",
        status: "review",
        original_text: original,
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
        image_available: false,
        results: [],
        decisions: [],
        rewrites: [],
        review_actions: [],
      },
    }),
  );
  await page.route("**/api/v1/moderation/**", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.endsWith("/text"))
      return route.fulfill({
        status: 201,
        json: {
          id: 55,
          status: "review",
          original_text: original,
          results: [{ provider: "azure_content_safety" }],
        },
      });
    if (request.method() === "POST" && url.endsWith("/decision")) {
      const { action } = request.postDataJSON();
      decisions.push(action);
      state.can_decide = false;
      state.latest = {
        ...state.latest,
        rewrite_status: action === "accept" ? "accepted" : "rejected",
        code: `rewrite_${action}ed_by_user`,
      };
      if (action === "accept") {
        state.can_request = false;
        state.eligible = false;
        state.eligibility_reason = "rewrite_already_accepted";
      }
    } else if (request.method() === "POST" && url.endsWith("/rewrite")) {
      keys.push(request.postDataJSON().request_key);
      if (mode === "missing-deployment")
        return route.fulfill({
          status: 503,
          json: { detail: "openai_deployment_not_found", submission_id: 55 },
        });
      state.attempts_remaining--;
      state.can_decide = mode !== "refused";
      state.can_request = mode !== "refused" && state.attempts_remaining > 0;
      state.latest = {
        id: 3 - state.attempts_remaining,
        rewrite_status: mode === "refused" ? "rejected" : "validated",
        rewritten_text: mode === "refused" ? null : candidate,
        rewritten_scores: mode === "refused" ? null : scores,
        validation_passed: mode !== "refused",
        code:
          mode === "refused"
            ? "harmful_or_ambiguous_intent"
            : "rewrite_validated",
        model: "explicit-browser-test",
        created_at: "2026-12-11T00:00:00Z",
      };
      if (mode === "refused") {
        state.can_request = false;
        state.eligible = false;
        state.eligibility_reason = "harmful_or_ambiguous_intent";
      }
    }
    return route.fulfill({ json: state });
  });
  return { state, decisions, keys };
}

test("live text validates before sending and stays distinct from sample data", async ({
  page,
}) => {
  const { keys } = await mockLive(page);
  await page.goto("/live/moderation/text");
  await expect(
    page.getByRole("heading", { name: "Live text moderation" }),
  ).toBeVisible();
  await expect(
    page.getByText("Sample data. No live AI", { exact: false }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Analyze text", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Enter some text",
  );
  expect(keys).toHaveLength(0);
});

test("analyzes text compares scores and persists acceptance after reload", async ({
  page,
}) => {
  const { decisions, state } = await mockLive(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/live/moderation/text");
  await page.getByLabel("Content to analyze").fill(original);
  await page.getByRole("button", { name: "Analyze text", exact: true }).click();
  await expect(page).toHaveURL(/\/live\/submissions\/55$/);
  await expect(page.getByText("Human review", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Suggest a safer alternative" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Suggested alternative" }),
  ).toBeVisible();
  await expect(page.getByText(candidate, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("meter", { name: "Original severity: Hate", exact: true }),
  ).toHaveAttribute("aria-valuenow", "4");
  await expect(
    page.getByRole("meter", { name: "Rewritten severity: Hate", exact: true }),
  ).toHaveAttribute("aria-valuenow", "0");
  await page
    .getByRole("button", { name: "Accept suggestion", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Request another suggestion" }),
  ).toBeDisabled();
  await page.reload();
  await expect(
    page.getByText("Suggestion accepted.", { exact: false }).first(),
  ).toBeVisible();
  expect(state.original_text).toBe(original);
  expect(decisions).toEqual(["accept"]);
  expect(errors).toEqual([]);
});

test("shows a low Azure score alongside the threat review decision", async ({
  page,
}) => {
  const { state } = await mockLive(page);
  state.original_scores = { ...scores, violence: 1, sexual: 2 };
  state.eligible = false;
  state.can_request = false;
  state.eligibility_reason = "sexual_violence_threat";
  await page.goto("/live/submissions/55");
  await expect(page.getByText("Human review", { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      "Possible explicit threat of sexual violence. Human review required.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("meter", {
      name: "Original severity: Violence",
      exact: true,
    }),
  ).toHaveAttribute("aria-valuenow", "1");
  await expect(page.getByText(/Low · Score 1$/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Suggest a safer alternative" }),
  ).toBeDisabled();
});

test("rejection allows a new attempt with a new request key", async ({
  page,
}) => {
  const { decisions, keys } = await mockLive(page);
  await page.goto("/live/submissions/55");
  await page
    .getByRole("button", { name: "Suggest a safer alternative" })
    .click();
  await page
    .getByRole("button", { name: "Reject suggestion", exact: true })
    .click();
  await expect(
    page.getByText("Suggestion rejected.", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Request another suggestion" })
    .click();
  await expect(
    page.getByText("1 of 3 rewrite attempts remaining."),
  ).toBeVisible();
  expect(decisions).toEqual(["reject"]);
  expect(keys).toHaveLength(2);
  expect(keys[0]).not.toBe(keys[1]);
});

test("harmful intent is refused without a candidate or accept action", async ({
  page,
}) => {
  await mockLive(page, "refused");
  await page.goto("/live/submissions/55");
  await page
    .getByRole("button", { name: "Suggest a safer alternative" })
    .click();
  await expect(
    page.getByRole("button", { name: "Request another suggestion" }),
  ).toBeDisabled();
  await expect(page.getByText(candidate, { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Accept suggestion", exact: true }),
  ).toHaveCount(0);
});

test("missing deployment is explained without a fabricated suggestion", async ({
  page,
}) => {
  await mockLive(page, "missing-deployment");
  await page.goto("/live/submissions/55");
  await page
    .getByRole("button", { name: "Suggest a safer alternative" })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "deployment name",
  );
  await expect(page.getByText(candidate, { exact: true })).toHaveCount(0);
});

test("withholds malformed unsafe response text", async ({ page }) => {
  const { state } = await mockLive(page);
  state.latest = {
    id: 1,
    rewrite_status: "failed",
    validation_passed: false,
    rewritten_text: "UNSAFE-DO-NOT-RENDER",
    rewritten_scores: null,
    code: "rewrite_failed",
    model: null,
    created_at: "2026-12-11T00:00:00Z",
  };
  await page.goto("/live/submissions/55");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "invalid response",
  );
  await expect(page.getByText("UNSAFE-DO-NOT-RENDER")).toHaveCount(0);
});

for (const width of [1440, 768, 390]) {
  test(`comparison fits at ${width}px with reduced motion`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockLive(page);
    await page.goto("/live/submissions/55");
    await page
      .getByRole("button", { name: "Suggest a safer alternative" })
      .click();
    await expect(page.getByText(candidate, { exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(
      await page
        .locator(".route-arrival")
        .evaluate((element) => getComputedStyle(element).animationName),
    ).toBe("none");
    if (width === 390) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await expect(
        page.getByRole("navigation", { name: "Live mobile navigation" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
    }
    await page.screenshot({
      path: `test-results/live-comparison-${width}.png`,
      fullPage: true,
    });
  });
}

test("live editor supports dark theme and keyboard navigation", async ({
  page,
}) => {
  await mockLive(page);
  await page.goto("/live/moderation/text");
  await page.getByLabel("Content to analyze").focus();
  await page.keyboard.type("A respectful complaint.");
  await page.keyboard.press("Tab");
  await expect(
    page.getByLabel("Content language", { exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByLabel("Context for the reviewer (optional)"),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Clear text" })).toBeFocused();
  await page.getByRole("button", { name: /Switch to dark theme/ }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
