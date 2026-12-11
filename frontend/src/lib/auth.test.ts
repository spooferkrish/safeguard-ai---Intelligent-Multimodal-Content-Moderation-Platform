import { describe, expect, it } from "vitest";
import {
  identitySchema,
  loginSchema,
  registrationSchema,
  safeReturnPath,
} from "@/lib/auth";

const values = {
  username: "member",
  email: "member@example.com",
  password: "A private long passphrase.",
  confirmPassword: "A private long passphrase.",
};
describe("real authentication boundaries", () => {
  it("keeps Unicode password limits consistent across registration and sign-in", () => {
    const password = "\u{1F642}".repeat(128);
    expect(
      registrationSchema.safeParse({
        ...values,
        password,
        confirmPassword: password,
      }).success,
    ).toBe(true);
    expect(loginSchema.safeParse({ ...values, password }).success).toBe(true);
    expect(
      loginSchema.safeParse({ ...values, password: password + "x" }).success,
    ).toBe(false);
  });
  it("normalizes identities without trimming passphrases", () => {
    const result = registrationSchema.parse({
      ...values,
      username: "  MEMBER  ",
      email: "MEMBER@EXAMPLE.COM",
      password: " A private long passphrase. ",
      confirmPassword: " A private long passphrase. ",
    });
    expect(result.username).toBe("member");
    expect(result.email).toBe("member@example.com");
    expect(result.password).toBe(" A private long passphrase. ");
  });
  it.each([
    "x".repeat(14),
    "x".repeat(129),
    " ".repeat(15),
    "x".repeat(15) + "\0",
  ])("rejects invalid registration passphrases", (password) => {
    expect(
      registrationSchema.safeParse({
        ...values,
        password,
        confirmPassword: password,
      }).success,
    ).toBe(false);
  });
  it("accepts Unicode passphrases and rejects mismatched confirmation", () => {
    const password = "\u{1F642}".repeat(15);
    expect(
      registrationSchema.safeParse({
        ...values,
        password,
        confirmPassword: password,
      }).success,
    ).toBe(true);
    expect(
      registrationSchema.safeParse({ ...values, confirmPassword: "different" })
        .success,
    ).toBe(false);
  });
  it.each(["a", "a b", "\u00e9clair"])(
    "keeps identity constraints compatible with SQLite",
    (username) => {
      expect(identitySchema.safeParse({ ...values, username }).success).toBe(
        false,
      );
    },
  );
  it("requires email and bounded nonempty login passwords", () => {
    expect(
      loginSchema.safeParse({ email: "invalid", password: "x" }).success,
    ).toBe(false);
    expect(loginSchema.safeParse({ ...values, password: "" }).success).toBe(
      false,
    );
    expect(
      loginSchema.safeParse({ ...values, password: "x".repeat(129) }).success,
    ).toBe(false);
  });
  it.each([
    "https://evil.invalid",
    "//evil.invalid",
    "/\\evil.invalid",
    "/login",
    "/live/../../outside",
  ])("blocks unsafe return navigation: %s", (value) => {
    expect(safeReturnPath(value, "user")).toBe("/live/moderation/text");
  });
  it("returns to safe live paths and uses role landing pages", () => {
    expect(safeReturnPath("/live/history?status=review", "user")).toBe(
      "/live/history?status=review",
    );
    expect(safeReturnPath(undefined, "admin")).toBe("/live/admin/analytics");
    expect(safeReturnPath(undefined, "moderator")).toBe("/live/reviews");
  });
});
