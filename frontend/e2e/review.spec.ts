import { expect, test } from "@playwright/test";
import { testTLS } from "./environment";

const api = process.env.E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";

test.describe("human moderation", () => {
  test.use({ storageState: "playwright/.auth/moderator.json" });

  test("filters enriched queue rows and validates required handoff comments", async ({
    page,
  }) => {
    await page.goto("/live/reviews");
    await expect(page.getByRole("table")).toContainText("browser-member");
    await page
      .getByLabel("Content type", { exact: true })
      .selectOption("image");
    await expect(
      page
        .getByRole("table")
        .getByRole("link", { name: "Submission 3", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("table")
        .getByRole("link", { name: "Submission 5", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Reset filters", exact: true })
      .click();
    await page.getByLabel("Priority", { exact: true }).selectOption("urgent");
    await expect(
      page.getByRole("heading", { name: "No submissions awaiting review" }),
    ).toBeVisible();
    await page.goto("/live/reviews/5");
    await page
      .getByRole("button", { name: "Request additional review", exact: true })
      .click();
    await expect(
      page.getByText(
        "Add a comment for rejection, escalation or additional review.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Recorded policy decision",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "AI rewrites", exact: true }),
    ).toBeVisible();
  });

  test("additional review requires a different reviewer and preserves owner-visible history", async ({
    page,
    browser,
  }) => {
    await page.goto("/live/reviews/5");
    await page
      .getByLabel("Review comments")
      .fill("A second perspective is required.");
    await page
      .getByRole("button", { name: "Request additional review", exact: true })
      .click();
    await expect(
      page.getByText(
        "A different reviewer must finalize the additional review.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Approve submission", exact: true }),
    ).toHaveCount(0);
    const other = await browser.newContext({
      ...testTLS,
      storageState: "playwright/.auth/second.json",
    });
    const second = await other.newPage();
    await second.goto("/live/reviews/5");
    await second
      .getByRole("button", { name: "Approve submission", exact: true })
      .click();
    await expect(
      second.getByText("This submission is no longer awaiting a decision.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(second.getByRole("table")).toContainText(
      "review.request_review",
    );
    const owner = await browser.newContext({
      ...testTLS,
      storageState: "playwright/.auth/member.json",
    });
    const response = await owner.request.get(api + "/submissions/5");
    const detail = await response.json();
    expect(detail.status).toBe("approved");
    expect(detail.decisions[0].decision).toBe("review");
    expect(detail.review_actions[0].comments).toBe(
      "A second perspective is required.",
    );
    await other.close();
    await owner.close();
  });

  test("escalated content can only be finalized by an administrator", async ({
    page,
    browser,
  }) => {
    await page.goto("/live/reviews/6");
    await page
      .getByLabel("Review comments")
      .fill("Administrator context is needed.");
    await page
      .getByRole("button", { name: "Escalate to administrator", exact: true })
      .click();
    await expect(
      page.getByText("An administrator must finalize this escalation.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/live\/reviews\/6$/);
    await page.goto("/live/reviews");
    await page.getByLabel("Priority", { exact: true }).selectOption("urgent");
    await expect(page.getByRole("table")).toContainText("Submission 6");
    const admin = await browser.newContext({
      ...testTLS,
      storageState: "playwright/.auth/admin.json",
    });
    const review = await admin.newPage();
    await review.goto("/live/reviews/6");
    await review
      .getByRole("button", { name: "Reject submission", exact: true })
      .click();
    await expect(
      review.getByText(
        "Add a comment for rejection, escalation or additional review.",
        { exact: true },
      ),
    ).toBeVisible();
    await review
      .getByLabel("Review comments")
      .fill("Administrator reviewed and rejected.");
    await review
      .getByRole("button", { name: "Reject submission", exact: true })
      .click();
    await expect(
      review.getByText("Administrator reviewed and rejected.", { exact: true }),
    ).toBeVisible();
    await expect(
      review.getByRole("button", { name: "Approve submission", exact: true }),
    ).toHaveCount(0);
    await admin.close();
  });

  test("stale browser decisions refresh capabilities without losing the session", async ({
    page,
    browser,
  }) => {
    const other = await browser.newContext({
      storageState: "playwright/.auth/second.json",
      ...testTLS,
    });
    const second = await other.newPage();
    await page.goto("/live/reviews/7");
    await second.goto("/live/reviews/7");
    await expect(
      second.getByRole("button", { name: "Approve submission", exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Review comments")
      .fill("Another reviewer should decide.");
    await page
      .getByRole("button", { name: "Request additional review", exact: true })
      .click();
    await expect(
      page.getByText("Another reviewer should decide.", { exact: true }),
    ).toBeVisible();
    await second
      .getByRole("button", { name: "Approve submission", exact: true })
      .click();
    await expect(
      second.getByText("Another review changed this submission.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(second).toHaveURL(/\/live\/reviews\/7$/);
    await expect(
      second.getByRole("button", {
        name: "Request additional review",
        exact: true,
      }),
    ).toHaveCount(0);
    await second
      .getByRole("button", { name: "Approve submission", exact: true })
      .click();
    await expect(
      second.getByText("This submission is no longer awaiting a decision.", {
        exact: true,
      }),
    ).toBeVisible();
    await other.close();
  });
});

test.describe("administrator dashboard", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });
  test("shows real aggregate totals trends category counts and filtered audit activity", async ({
    page,
    context,
  }) => {
    await page.goto("/live/admin/analytics");
    const totals = await (
      await context.request.get(api + "/analytics/overview")
    ).json();
    await expect(
      page
        .getByRole("group", { name: "Total submissions", exact: true })
        .locator(".metric-value"),
    ).toHaveText(String(totals.total));
    await expect(
      page
        .getByRole("group", { name: "High-risk submissions", exact: true })
        .locator(".metric-value"),
    ).toHaveText(String(totals.high_risk_count));
    await expect(
      page.getByRole("heading", { name: "Moderation trends", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Category distribution", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Recent moderator activities",
        exact: true,
      }),
    ).toBeVisible();
    await page.getByLabel("From date (UTC)").fill("2026-12-12");
    await page.getByLabel("To date (UTC)").fill("2026-12-01");
    await page
      .getByRole("button", { name: "Apply dates", exact: true })
      .click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "ordered range",
    );
    await page.goto("/live/admin/audit-logs");
    await page.getByLabel("Activity", { exact: true }).selectOption("review.");
    await page
      .getByRole("button", { name: "Apply filters", exact: true })
      .click();
    await expect(page.getByRole("table")).toContainText("review.escalate");
    await expect(page.getByRole("table")).not.toContainText("auth.login");
  });

  for (const width of [1440, 768, 390]) {
    test(`dashboard and evidence fit ${width}px with working navigation`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const path of [
        "/live/admin/analytics",
        "/live/reviews",
        "/live/reviews/3",
        "/live/admin/audit-logs",
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(
          page.getByText("Loading saved records…", { exact: true }),
        ).toHaveCount(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          path,
        ).toBe(true);
      }
      if (width === 390) {
        const trigger = page.getByRole("button", { name: "Open navigation" });
        await trigger.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
      }
      await page.goto("/live/admin/analytics");
      await expect(
        page.getByRole("group", { name: "Total submissions", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Loading saved records\u2026", { exact: true }),
      ).toHaveCount(0);
      await page.screenshot({
        path: `test-results/phase7-dashboard-${width}.png`,
        fullPage: true,
      });
    });
  }
});
