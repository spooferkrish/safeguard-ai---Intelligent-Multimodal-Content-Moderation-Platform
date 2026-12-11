import { expect, test } from "@playwright/test";

const api = process.env.E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";
const origin = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3001";
const password = "Browser testing passphrase only.";

test("server guards, real sign-in, HttpOnly cookies and cross-tab logout", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/live/history");
  await expect(page).toHaveURL(/\/login/);
  await page
    .getByLabel("Email address", { exact: true })
    .fill("member@browser.safeguard.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/live\//);
  const cookie = (await context.cookies()).find(
    (item) => item.name === "safeguard_session",
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.secure).toBe(new URL(origin).protocol === "https:");
  expect(cookie?.sameSite).toBe("Lax");
  expect(
    await page.evaluate(
      () =>
        document.cookie +
        JSON.stringify(localStorage) +
        JSON.stringify(sessionStorage),
    ),
  ).not.toContain(cookie!.value);
  const second = await context.newPage();
  await second.goto("/live/history");
  await expect(
    second.getByRole("heading", { name: "My submission history" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(second).toHaveURL(/\/login/);
  const replay = await context.request.get(api + "/auth/me", {
    headers: { Cookie: `safeguard_session=${cookie!.value}` },
  });
  expect(replay.status()).toBe(401);
});

test("registration creates a personal account with an empty private history", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  const suffix = Date.now().toString();
  await page.goto("/register");
  await page.getByLabel("Username", { exact: true }).fill("new-" + suffix);
  await page
    .getByLabel("Email address", { exact: true })
    .fill(suffix + "@browser.safeguard.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/\/live\//);
  await page.goto("/live/history");
  await expect(
    page.getByRole("heading", { name: "My submission history" }),
  ).toBeVisible();
  expect(
    (await (await context.request.get(api + "/submissions")).json()).total,
  ).toBe(0);
  expect((await context.request.get(api + "/admin/users")).status()).toBe(403);
});

test("invalid credentials are generic and users cannot read another account", async ({
  page,
  context,
}) => {
  expect((await context.request.get(api + "/submissions/4")).status()).toBe(
    404,
  );
  await page.goto("/live/admin/users");
  await expect(page).toHaveURL(/\/unauthorized/);
  await context.clearCookies();
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("missing@browser.safeguard.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(
    (await context.cookies()).some((item) => item.name === "safeguard_session"),
  ).toBe(false);
});

test.describe("moderator", () => {
  test.use({ storageState: "playwright/.auth/moderator.json" });
  test("reviews flagged evidence and persists an owner-visible comment", async ({
    page,
    context,
  }) => {
    await page.goto("/live/reviews");
    await expect(
      page.getByRole("heading", { name: "Human review queue" }),
    ).toBeVisible();
    await page.goto("/live/reviews/1");
    await page
      .getByLabel("Review comments")
      .fill("Browser verification: context reviewed.");
    await page
      .getByRole("button", { name: "Approve submission", exact: true })
      .click();
    await expect(
      page.getByText("Browser verification: context reviewed.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (
        await context.request.post(api + "/reviews/1/decision", {
          headers: { Origin: origin },
          data: { action: "reject", comments: "Stale review" },
        })
      ).status(),
    ).toBe(409);
    const detail = await (await context.request.get(api + "/reviews/1")).json();
    expect(detail.status).toBe("approved");
    expect(detail.decisions[0].decision).toBe("review");
    expect((await context.request.get(api + "/admin/users")).status()).toBe(
      403,
    );
    await page.goto("/live/reviews/3");
    await expect(
      page.getByRole("img", { name: /Submitted image/ }),
    ).toBeVisible();
  });
});

test.describe("administrator", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });
  test("manages staff roles policies analytics and sanitized audits", async ({
    page,
  }) => {
    await page.goto("/live/admin/users");
    await page
      .getByLabel("Role for browser-target", { exact: true })
      .selectOption("moderator");
    const row = page
      .getByRole("row")
      .filter({ hasText: "target@browser.safeguard.test" });
    await row
      .getByRole("button", { name: "Save account", exact: true })
      .click();
    await expect(
      row.getByRole("button", { name: "Save account", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByLabel("Role for browser-admin", { exact: true }),
    ).toBeDisabled();
    await page.goto("/live/admin/policies");
    await page.getByLabel("Version name").fill("browser-policy-v1");
    await page
      .getByRole("button", { name: "Publish and activate", exact: true })
      .click();
    await expect(
      page.getByText("Published and activated browser-policy-v1.", {
        exact: true,
      }),
    ).toBeVisible();
    await page.goto("/live/admin/analytics");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Moderation dashboard",
    );
    await page.goto("/live/admin/audit-logs");
    await expect(page.getByRole("table")).toContainText("policy");
    await expect(page.getByRole("table")).not.toContainText(password);
  });
});

test.describe("profile", () => {
  test.use({ storageState: "playwright/.auth/profile.json" });
  test("requires password confirmation and revokes all sessions after editing", async ({
    page,
    context,
  }) => {
    const before = (await context.cookies()).find(
      (item) => item.name === "safeguard_session",
    )!;
    await page.goto("/live/profile");
    await page
      .getByLabel("Username", { exact: true })
      .fill("browser-profile-updated");
    await page
      .getByLabel("Email address", { exact: true })
      .fill("updated@browser.safeguard.test");
    await page
      .getByLabel("Current password", { exact: true })
      .fill("wrong current password");
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(
      page.getByText("The current password is incorrect.", { exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/live\/profile/);
    await expect(
      page.getByRole("button", { name: "Save profile", exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByLabel("Current password", { exact: true }),
    ).toHaveValue("");
    await page.getByLabel("Current password", { exact: true }).fill(password);
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(page).toHaveURL(/\/login\?updated=1/);
    expect(
      (
        await context.request.get(api + "/auth/me", {
          headers: { Cookie: `safeguard_session=${before.value}` },
        })
      ).status(),
    ).toBe(401);
    await page
      .getByLabel("Email address", { exact: true })
      .fill("updated@browser.safeguard.test");
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/live\//);
  });
});

for (const width of [1440, 768, 390]) {
  test(`private pages and navigation fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of [
      "/live/history",
      "/live/profile",
      "/live/moderation/image",
    ]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    if (width === 390) {
      const trigger = page.getByRole("button", { name: "Open navigation" });
      await trigger.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    }
    await page.screenshot({
      path: `test-results/auth-workspace-${width}.png`,
      fullPage: true,
    });
  });
}
