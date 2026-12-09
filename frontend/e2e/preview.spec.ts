import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), "public/preview/workspace.json"), "utf8"),
);
const dataPattern = "**/preview/workspace.json";
const routes = [
  ["/dashboard", "Dashboard"],
  ["/moderation/text", "Text moderation"],
  ["/moderation/image", "Image moderation"],
  ["/submissions/SG-1002", "Moderation result"],
  ["/submissions/SG-1002/rewrite", "Rewrite comparison"],
  ["/review-queue", "Human review queue"],
  ["/history", "Submission history"],
  ["/analytics", "Analytics"],
  ["/users", "User management"],
  ["/policies", "Moderation policies"],
  ["/settings", "Profile and account"],
] as const;

async function open(page: Page, url: string, title: string) {
  await page.goto(url);
  await expect(
    page.getByRole("heading", { level: 1, name: title, exact: true }),
  ).toBeVisible();
}
async function navigate(page: Page, label: string) {
  await page
    .getByRole("navigation")
    .getByRole("link", { name: label, exact: true })
    .click();
}
function metric(page: Page, label: string) {
  return page
    .getByRole("group", { name: label, exact: true })
    .locator(".metric-value");
}

test("renders every workspace route without runtime errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const [route, title] of routes) {
    await open(page, route, title);
    await expect(
      page.getByText("Sample data. No live AI or authentication.", {
        exact: false,
      }),
    ).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("landing sample scenarios and workflow controls work", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Review content.",
  );
  for (const picture of await page.locator(".product-shot").all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toHaveJSProperty("complete", true);
    await expect(picture).not.toHaveJSProperty("naturalWidth", 0);
  }
  await page.getByLabel("Choose a sample scenario").selectOption("SG-1003");
  await expect(page.locator(".hero-preview")).toContainText("Blocked");
  await page.getByRole("button", { name: "Human review", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Keep a human in the loop" }),
  ).toBeVisible();
  await page.getByText("Are my files uploaded?", { exact: true }).click();
  await expect(
    page.getByText("No. Image previews are prepared locally", { exact: false }),
  ).toBeVisible();
});

test("auth forms validate without credentials, sessions or email delivery", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await page.goto("/register");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText("Enter your name.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Full name", { exact: true }).fill("Preview Member");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("member@safeguard.example");
  await page
    .getByLabel("Password", { exact: true })
    .fill("sample-password-123");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("different-password");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText("Passwords must match.", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("sample-password-123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "No account was created",
  );
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("member@safeguard.example");
  await page
    .getByLabel("Password", { exact: true })
    .fill("sample-password-123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "No session was created",
  );
  await page.goto("/forgot-password");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("member@safeguard.example");
  await page.getByRole("button", { name: "Request reset" }).click();
  await expect(page.getByRole("status")).toContainText("No email was sent");
  expect(posts).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
  expect(
    await page.evaluate(
      () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage),
    ),
  ).not.toContain("sample-password-123");
});

test("custom text stays local and never inherits a fabricated sample result", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await open(page, "/moderation/text", "Text moderation");
  await page.getByRole("button", { name: "Prepare text", exact: true }).click();
  await expect(
    page.getByText("Enter some text to prepare.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Content to prepare").fill("x".repeat(5001));
  await page.getByRole("button", { name: "Prepare text", exact: true }).click();
  await expect(
    page.getByText("Keep your text within 5,000 characters.", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Content to prepare")
    .fill("A private custom draft for this browser test.");
  await page.getByRole("button", { name: "Prepare text", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "It has not been analyzed or sent anywhere",
  );
  await page.getByRole("link", { name: "View selected sample result" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Moderation result" }),
  ).toBeVisible();
  await expect(
    page.getByText("A private custom draft for this browser test.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      "I’m so angry I could break something. Please resolve this.",
      { exact: true },
    ),
  ).toBeVisible();
  expect(posts).toEqual([]);
});

test("sample text selection fills the editor and counts Unicode characters", async ({
  page,
}) => {
  await open(page, "/moderation/text", "Text moderation");
  await page.getByRole("button", { name: /A welcome worth sharing/ }).click();
  await expect(page.getByLabel("Content to prepare")).toHaveValue(
    "Welcome to the community. We’re glad you’re here.",
  );
  await page.getByLabel("Content to prepare").fill("🙂🙂");
  await expect(page.locator(".character-count")).toContainText("2 / 5,000");
  await page.getByRole("button", { name: "Clear text", exact: true }).click();
  await expect(page.getByLabel("Content to prepare")).toHaveValue("");
});

test("prepares and removes a real local image without uploading", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await open(page, "/moderation/image", "Image moderation");
  await page
    .getByLabel("Choose image file")
    .setInputFiles(join(process.cwd(), "public/preview/sample-workspace.jpg"));
  await expect(
    page.getByAltText("Local preview of sample-workspace.jpg"),
  ).toBeVisible();
  await expect(
    page.getByText("Image prepared locally.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove image" }).click();
  await expect(
    page.getByAltText("Local preview of sample-workspace.jpg"),
  ).toHaveCount(0);
  expect(posts).toEqual([]);
});

test("rejects unsupported oversized and undecodable files", async ({
  page,
}) => {
  await open(page, "/moderation/image", "Image moderation");
  await page.getByLabel("Choose image file").setInputFiles({
    name: "unsafe.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg/>"),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Choose a PNG or JPEG",
  );
  await page.getByLabel("Choose image file").setInputFiles({
    name: "large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "no larger than 5 MiB",
  );
  await page.getByLabel("Choose image file").setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "could not be decoded",
  );
});

test("accepting a sample rewrite does not approve the original", async ({
  page,
}) => {
  await open(page, "/submissions/SG-1002/rewrite", "Rewrite comparison");
  await page
    .getByRole("button", { name: "Accept sample suggestion", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sample suggestion accepted" }),
  ).toBeDisabled();
  await expect(page.getByRole("status")).toContainText(
    "original decision is unchanged",
  );
  const original = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Original sample", exact: true }),
  });
  await expect(original).toContainText("Needs review");
  await navigate(page, "Dashboard");
  await expect(metric(page, "Pending human reviews")).toHaveText("3");
});

test("review decisions reconcile dashboard history and result notes", async ({
  page,
}) => {
  await open(page, "/review-queue", "Human review queue");
  await page
    .getByLabel("Review note", { exact: false })
    .fill("Context checked in the sample review.");
  await page.getByLabel("Content type", { exact: true }).selectOption("image");
  await expect(page.getByLabel("Review note", { exact: false })).toHaveValue(
    "",
  );
  await page
    .getByLabel("Review note", { exact: false })
    .fill("Draft for the image only.");
  await page.getByLabel("Content type", { exact: true }).selectOption("");
  await expect(page.getByLabel("Review note", { exact: false })).toHaveValue(
    "Context checked in the sample review.",
  );
  await page
    .getByRole("button", { name: "Approve sample", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm sample approval" }).click();
  await page.getByLabel("Content type", { exact: true }).selectOption("image");
  await expect(page.getByLabel("Review note", { exact: false })).toHaveValue(
    "Draft for the image only.",
  );
  await navigate(page, "Dashboard");
  await expect(metric(page, "Total submissions")).toHaveText("12");
  await expect(metric(page, "Approved content")).toHaveText("7");
  await expect(metric(page, "Pending human reviews")).toHaveText("2");
  await navigate(page, "Submission history");
  await page.getByLabel("Search submissions").fill("SG-1002");
  await expect(page.locator("tbody tr")).toContainText("Approved");
  await page
    .getByRole("link", { name: "A heated customer reply", exact: true })
    .click();
  await expect(
    page.getByText("Context checked in the sample review.", { exact: true }),
  ).toBeVisible();
});

test("rejection changes only the selected pending sample", async ({ page }) => {
  await open(page, "/review-queue", "Human review queue");
  await page
    .getByRole("button", { name: "Reject sample", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm sample rejection" }).click();
  await navigate(page, "Dashboard");
  await expect(metric(page, "Blocked content")).toHaveText("4");
  await expect(metric(page, "Pending human reviews")).toHaveText("2");
});

test("history supports pagination combined filters and empty recovery", async ({
  page,
}) => {
  await open(page, "/history", "Submission history");
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 2", { exact: true })).toBeVisible();
  await page.getByLabel("Outcome", { exact: true }).selectOption("blocked");
  await page.getByLabel("Category", { exact: true }).selectOption("violence");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("SG-1003");
  await page.getByLabel("Search submissions").fill("no matching submission");
  await expect(
    page.getByRole("heading", { name: "No matching submissions" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show all samples" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
});

test("analytics dates filter the same sample records", async ({ page }) => {
  await open(page, "/analytics", "Analytics");
  await page
    .getByLabel("Sample period from (UTC)", { exact: true })
    .fill("2026-12-07");
  await expect(metric(page, "Total submissions")).toHaveText("1");
  await page.getByRole("button", { name: "Reset dates" }).click();
  await expect(metric(page, "Total submissions")).toHaveText("12");
  await page.getByText("View chart data", { exact: true }).first().click();
  await expect(
    page.getByRole("columnheader", { name: "Date (UTC)" }).first(),
  ).toBeVisible();
});

test("sample users can be added edited and validated without invitations", async ({
  page,
}) => {
  await open(page, "/users", "User management");
  await page
    .getByRole("button", { name: "Add sample user", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("Preview Reviewer");
  await dialog.getByLabel("Email address").fill("maya@safeguard.example");
  await dialog
    .getByRole("button", { name: "Add sample user", exact: true })
    .click();
  await expect(
    dialog.getByText("That email already belongs to a sample user.", {
      exact: true,
    }),
  ).toBeVisible();
  await dialog.getByLabel("Email address").fill("reviewer@safeguard.example");
  await dialog.getByLabel("Sample role").selectOption("moderator");
  await dialog
    .getByRole("button", { name: "Add sample user", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "No account was created",
  );
  await page.getByRole("button", { name: "Edit Preview Reviewer" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Active in the sample workspace")
    .uncheck();
  await page.getByRole("button", { name: "Save sample user" }).click();
  await expect(
    page.locator("tbody tr").filter({ hasText: "Preview Reviewer" }),
  ).toContainText("Inactive");
});

test("profile edits update the user list and reset restores the fixtures", async ({
  page,
}) => {
  await open(page, "/settings", "Profile and account");
  await page.getByLabel("Display name", { exact: true }).fill("Maya Preview");
  await page.getByRole("button", { name: "Save preview profile" }).click();
  await expect(page.getByRole("status")).toContainText("Sample profile saved");
  await navigate(page, "User management");
  await expect(
    page.locator("tbody tr").filter({ hasText: "maya@safeguard.example" }),
  ).toContainText("Maya Preview");
  await page
    .getByRole("button", { name: "Reset preview", exact: true })
    .click();
  await page.getByRole("button", { name: "Reset sample data" }).click();
  await expect(
    page.locator("tbody tr").filter({ hasText: "maya@safeguard.example" }),
  ).toContainText("Maya Fernando");
});

test("policy changes persist temporarily without changing sample outcomes", async ({
  page,
}) => {
  await open(page, "/policies", "Moderation policies");
  await page.getByLabel("Hate", { exact: true }).selectOption("low");
  await page.getByLabel("Require human review for flagged content").uncheck();
  await page.getByRole("button", { name: "Save preview policy" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Existing sample outcomes are unchanged",
  );
  await navigate(page, "Dashboard");
  await expect(metric(page, "Blocked content")).toHaveText("3");
  await navigate(page, "Moderation policies");
  await expect(page.getByLabel("Hate", { exact: true })).toHaveValue("low");
  await page.reload();
  await expect(page.getByLabel("Hate", { exact: true })).toHaveValue("medium");
});

test("loading error retry and empty states use actual fixture requests", async ({
  page,
}) => {
  await page.route(dataPattern, (route) =>
    route.fulfill({ json: { kind: "live" } }),
  );
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Sample workspace unavailable" }),
  ).toBeVisible();
  await page.unroute(dataPattern);
  await page.getByRole("button", { name: "Retry loading" }).click();
  await expect(metric(page, "Total submissions")).toHaveText("12");
  await page.route(dataPattern, (route) =>
    route.fulfill({ json: { ...fixture, submissions: [], activities: [] } }),
  );
  await page.reload();
  await expect(metric(page, "Total submissions")).toHaveText("0");
  await expect(
    page.getByRole("heading", { name: "No sample activity yet" }),
  ).toBeVisible();
  await navigate(page, "Review queue");
  await expect(
    page.getByRole("heading", { name: "No samples need review" }),
  ).toBeVisible();
});

test("pending sample loading shows a stable skeleton then resolves", async ({
  page,
}) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(dataPattern, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("status", { name: "Loading sample workspace" }),
    ).toBeVisible();
  } finally {
    release();
  }
  await expect(metric(page, "Total submissions")).toHaveText("12");
});

test("unknown results and unavailable rewrites give a useful next step", async ({
  page,
}) => {
  await page.goto("/submissions/SG-9999");
  await expect(
    page.getByRole("heading", { name: "Submission not found" }),
  ).toBeVisible();
  await page.goto("/submissions/SG-1003/rewrite");
  await expect(
    page.getByRole("heading", { name: "Rewrite unavailable" }),
  ).toBeVisible();
  await page.goto("/missing-page");
  await expect(
    page.getByRole("heading", { name: "This page isn’t here" }),
  ).toBeVisible();
});

test("themes and sidebar preferences persist through reload", async ({
  page,
}) => {
  await open(page, "/dashboard", "Dashboard");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
});

test("dialogs restore keyboard focus and mobile navigation traps focus", async ({
  page,
}) => {
  await open(page, "/users", "User management");
  const trigger = page.getByRole("button", {
    name: "Add sample user",
    exact: true,
  });
  await trigger.click();
  await expect(page.getByRole("dialog").getByLabel("Full name")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  expect(
    await page
      .getByRole("dialog")
      .evaluate((element) => element.contains(document.activeElement)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page.getByRole("dialog", { name: "Workspace navigation" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Text moderation", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Text moderation", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("navigation stays usable when browser preference storage is blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Blocked", "QuotaExceededError");
    };
  });
  await open(page, "/dashboard", "Dashboard");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
});

test("reduced motion disables the landing entrance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(
    await page
      .locator(".hero-copy")
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none");
});

for (const width of [1440, 768, 390]) {
  for (const theme of ["light", "dark"]) {
    test(`${theme} pages fit the ${width}px viewport`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(
        (value) => localStorage.setItem("theme", value),
        theme,
      );
      for (const [route, title] of routes) {
        await open(page, route, title);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
          route,
        ).toBe(true);
      }
      await page.goto("/login");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      await page.goto("/");
      await expect(page.getByLabel("Choose a sample scenario")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });
  }
}
