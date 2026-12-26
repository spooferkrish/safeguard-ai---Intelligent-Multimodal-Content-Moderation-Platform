import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LiveProfile } from "@/components/live/profile";

const { identity } = vi.hoisted(() => ({
  identity: {
    user: {
      id: 1,
      username: "member",
      email: "member@example.com",
      role: "user",
      is_active: true,
      has_password: true,
      google_linked: false,
    },
  },
}));
vi.mock("@/components/auth/session", () => ({
  useIdentity: () => ({ user: identity.user, endSession: vi.fn() }),
}));
vi.mock("@/hooks/use-live-query", () => ({
  useLiveQuery: () => ({ data: { google_enabled: true } }),
}));
beforeEach(() => {
  identity.user.has_password = true;
  identity.user.google_linked = false;
});

describe("Google profile authentication", () => {
  it("keeps password confirmation and explicit Google linking on password accounts", () => {
    const html = renderToStaticMarkup(createElement(LiveProfile));
    expect(html).toContain('id="profile-current-password"');
    expect(html).toContain("Link Google account");
    expect(html).toContain('id="google-link-password"');
  });
  it("makes Google-only email read-only and offers Google confirmation for username changes", () => {
    identity.user.has_password = false;
    identity.user.google_linked = true;
    const html = renderToStaticMarkup(createElement(LiveProfile));
    expect(html).toContain("Confirm changes with Google");
    expect(html).toMatch(/<input[^>]*readOnly=""[^>]*id="profile-email"/);
    expect(html).not.toContain('id="profile-current-password"');
    expect(html).not.toContain("Link Google account");
    expect(html).toContain("Google is linked");
  });
});
