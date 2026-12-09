import { describe, expect, it } from "vitest";

import { resolveApiBaseUrl } from "@/lib/config";

describe("public API configuration", () => {
  it("defaults to the local versioned backend", () => {
    expect(resolveApiBaseUrl(undefined)).toBe("http://127.0.0.1:8000/api/v1");
  });

  it("normalizes a valid base URL", () => {
    expect(resolveApiBaseUrl("https://api.example.com/api/v1/")).toBe(
      "https://api.example.com/api/v1",
    );
  });

  it.each([
    "",
    "invalid",
    "/api/v1",
    "ftp://api.example.com/api/v1",
    "https://user:secret@api.example.com",
    "https://api.example.com?token=secret",
    "https://api.example.com#fragment",
  ])("rejects unsafe or invalid URLs: %s", (value) => {
    expect(() => resolveApiBaseUrl(value)).toThrow(
      "NEXT_PUBLIC_API_BASE_URL must be an absolute HTTP(S) URL",
    );
  });
});
