import { describe, expect, it } from "vitest";

import {
  authFormSchema,
  imageFileSchema,
  MAX_IMAGE_SIZE,
  textSubmissionSchema,
} from "./forms";

const account = {
  name: "Asha Silva",
  email: "asha@safeguard.example",
  password: "sample-password-123",
  confirmPassword: "sample-password-123",
};

describe("authentication preview validation", () => {
  it("checks registration and matching passwords without a session action", () => {
    expect(authFormSchema("register").safeParse(account).success).toBe(true);
    expect(
      authFormSchema("register").safeParse({
        ...account,
        confirmPassword: "different",
      }).success,
    ).toBe(false);
    expect(
      authFormSchema("register").safeParse({ ...account, name: " " }).success,
    ).toBe(false);
    expect(
      authFormSchema("register").safeParse({
        ...account,
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
  });
  it("requires valid email addresses and bounded password input", () => {
    for (const mode of ["login", "register", "forgot"] as const) {
      expect(
        authFormSchema(mode).safeParse({ ...account, email: "invalid" })
          .success,
      ).toBe(false);
    }
    expect(
      authFormSchema("login").safeParse({ ...account, password: "" }).success,
    ).toBe(false);
    expect(
      authFormSchema("login").safeParse({
        ...account,
        password: "x".repeat(129),
      }).success,
    ).toBe(false);
    expect(
      authFormSchema("forgot").safeParse({
        ...account,
        password: "",
        confirmPassword: "",
        name: "",
      }).success,
    ).toBe(true);
  });
});

describe("local content preparation boundaries", () => {
  it("rejects blank text and counts Unicode characters consistently", () => {
    expect(textSubmissionSchema.safeParse({ content: " \n\t" }).success).toBe(
      false,
    );
    expect(
      textSubmissionSchema.safeParse({ content: "🙂".repeat(5000) }).success,
    ).toBe(true);
    expect(
      textSubmissionSchema.safeParse({ content: "x".repeat(5001) }).success,
    ).toBe(false);
  });
  it("allows only nonempty PNG and JPEG files up to the preview limit", () => {
    expect(
      imageFileSchema.safeParse(
        new File(["x"], "sample.png", { type: "image/png" }),
      ).success,
    ).toBe(true);
    expect(
      imageFileSchema.safeParse(
        new File([new Uint8Array(MAX_IMAGE_SIZE)], "sample.jpg", {
          type: "image/jpeg",
        }),
      ).success,
    ).toBe(true);
    expect(
      imageFileSchema.safeParse(
        new File([], "empty.png", { type: "image/png" }),
      ).success,
    ).toBe(false);
    expect(
      imageFileSchema.safeParse(
        new File([new Uint8Array(MAX_IMAGE_SIZE + 1)], "large.png", {
          type: "image/png",
        }),
      ).success,
    ).toBe(false);
    expect(
      imageFileSchema.safeParse(
        new File(["<svg/>"], "sample.svg", { type: "image/svg+xml" }),
      ).success,
    ).toBe(false);
  });
  it.each([undefined, null, {}, 123, "not a file"])(
    "rejects non-file values without crashing",
    (value) => {
      expect(imageFileSchema.safeParse(value).success).toBe(false);
    },
  );
});
