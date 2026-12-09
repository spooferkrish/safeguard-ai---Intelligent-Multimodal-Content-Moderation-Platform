import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api";
import { getHealth, getReadiness } from "@/services/health";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("health API client", () => {
  it("validates health and readiness responses and uses uncached credential-free requests", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ status: "ok" }))
      .mockResolvedValueOnce(
        Response.json({ status: "ready", database: "ok" }),
      );

    await expect(getHealth()).resolves.toEqual({ status: "ok" });
    await expect(getReadiness()).resolves.toEqual({
      status: "ready",
      database: "ok",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:8000/api/v1/health",
      expect.objectContaining({ cache: "no-store", credentials: "omit" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:8000/api/v1/ready",
      expect.any(Object),
    );
  });

  it("retains HTTP status without exposing the error body", async () => {
    fetchMock.mockResolvedValue(
      new Response("private server details", { status: 503 }),
    );
    await expect(getReadiness()).rejects.toMatchObject({
      name: "ApiError",
      status: 503,
      message: "The service returned an unsuccessful response.",
    });
  });

  it.each([
    Response.json({ status: "unknown" }),
    Response.json(null),
    new Response("<private-invalid-json>"),
  ])("rejects malformed responses", async (response) => {
    fetchMock.mockResolvedValue(response);
    await expect(getHealth()).rejects.toThrow(
      "The service returned an invalid response.",
    );
  });

  it("rejects a readiness response that omits database status", async () => {
    fetchMock.mockResolvedValue(Response.json({ status: "ready" }));
    await expect(getReadiness()).rejects.toBeInstanceOf(ApiError);
  });

  it("sanitizes network failures", async () => {
    fetchMock.mockRejectedValue(new TypeError("private network details"));
    await expect(getHealth()).rejects.toThrow(
      "Could not connect to the service.",
    );
  });

  it("times out a request after the configured five-second deadline", async () => {
    const deadline = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(deadline.signal);
    fetchMock.mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener(
            "abort",
            () => reject(options.signal?.reason),
            { once: true },
          );
        }),
    );

    const pending = getHealth();
    const assertion = expect(pending).rejects.toThrow(
      "The connection check timed out.",
    );
    deadline.abort(new DOMException("Deadline reached", "TimeoutError"));
    await assertion;
    expect(timeout).toHaveBeenCalledWith(5_000);
  });

  it("preserves parent cancellation so superseded checks can be ignored", async () => {
    const controller = new AbortController();
    const reason = new DOMException("Superseded", "AbortError");
    controller.abort(reason);
    fetchMock.mockRejectedValue(reason);

    await expect(getHealth(controller.signal)).rejects.toBe(reason);
  });
});
