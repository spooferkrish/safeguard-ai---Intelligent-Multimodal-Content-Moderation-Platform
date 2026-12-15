import { describe, expect, it } from "vitest";

import {
  apiBaseUrl,
  resolveApiBaseUrl,
  resolveInternalApiBaseUrl,
} from "@/lib/config";

describe("public API configuration", () => {
  it("keeps container service addresses separate from the public browser URL", () => {
    expect(resolveInternalApiBaseUrl("http://backend:8000/api/v1/")).toBe(
      "http://backend:8000/api/v1",
    );
    expect(resolveInternalApiBaseUrl(undefined)).toBe(apiBaseUrl);
    expect(apiBaseUrl).not.toContain("backend:");
    expect(() =>
      resolveInternalApiBaseUrl("http://user:secret@backend:8000"),
    ).toThrow("INTERNAL_API_BASE_URL");
  });
  it("defaults to the local versioned backend", () => {
    expect(resolveApiBaseUrl(undefined)).toBe("http://127.0.0.1:8000/api/v1");
  });
  it("keeps local browser and API cookies on the same hostname", () => {
    expect(resolveApiBaseUrl(undefined, "localhost")).toBe(
      "http://localhost:8000/api/v1",
    );
    expect(resolveApiBaseUrl(undefined, "127.0.0.1")).toBe(
      "http://127.0.0.1:8000/api/v1",
    );
    expect(resolveApiBaseUrl("https://api.example.com/api/v1", "localhost")).toBe(
      "https://api.example.com/api/v1",
    );
    expect(resolveApiBaseUrl(undefined, "untrusted.example")).toBe(
      "http://127.0.0.1:8000/api/v1",
    );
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
