import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("public navigation opens the authenticated workspace without sample data", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Review content.",
  );
  await expect(page.getByRole("main")).not.toContainText(
    /sample|demo|preview/i,
  );
  for (const href of [
    "/live/moderation/text",
    "/live/moderation/image",
    "/live/history",
  ]) {
    await expect(page.locator(`main a[href="${href}"]`)).toBeVisible();
  }
  expect(requests.some((url) => url.includes("/preview/"))).toBe(false);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Open workspace" })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});

test("legacy workspace URLs redirect to protected live routes", async ({
  request,
}) => {
  const routes = {
    "/dashboard": "/live",
    "/moderation/text": "/live/moderation/text",
    "/moderation/image": "/live/moderation/image",
    "/history": "/live/history",
    "/review-queue": "/live/reviews",
    "/analytics": "/live/admin/analytics",
    "/users": "/live/admin/users",
    "/policies": "/live/admin/policies",
    "/settings": "/live/profile",
    "/submissions/SG-1002": "/live/submissions/SG-1002",
    "/submissions/SG-1002/rewrite": "/live/submissions/SG-1002",
  };
  for (const [source, destination] of Object.entries(routes)) {
    const response = await request.get(source, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(new URL(response.headers().location, response.url()).pathname).toBe(
      destination,
    );
    const guarded = await request.get(destination, { maxRedirects: 0 });
    expect(guarded.status()).toBe(307);
    expect(new URL(guarded.headers().location, guarded.url()).pathname).toBe(
      "/login",
    );
  }
});

test("demo assets are unavailable and the public page fits mobile", async ({
  page,
  request,
}) => {
  for (const path of [
    "/preview/workspace.json",
    "/preview/sample-workspace.jpg",
    "/preview/screens/review.jpg",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("main").getByRole("link", { name: "Open workspace" }),
  ).toBeVisible();
});
