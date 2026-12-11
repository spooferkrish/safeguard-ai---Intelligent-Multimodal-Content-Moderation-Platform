import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  decideRewrite,
  LiveApiError,
  liveMessage,
  moderateText,
  readRewrite,
  requestRewrite,
  rewriteViewSchema,
} from "@/services/live-moderation";

const fetchMock = vi.fn<typeof fetch>();
const scores = { hate: 0, violence: 0, "self-harm": 0, sexual: 0 };
const view = {
  submission_id: 1,
  submission_status: "review",
  original_text: "Original",
  original_scores: { ...scores, hate: 4 },
  latest: {
    id: 2,
    rewrite_status: "validated",
    rewritten_text: "A respectful complaint.",
    rewritten_scores: scores,
    validation_passed: true,
    code: "rewrite_validated",
    model: "model-version",
    created_at: "2026-12-11T00:00:00Z",
  },
  eligible: true,
  eligibility_reason: null,
  attempts_remaining: 2,
  configured: true,
  can_request: true,
  can_decide: true,
};
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("live moderation contracts", () => {
  it.each([
    [401, "authentication_required", 1],
    [401, "invalid_credentials", 0],
    [403, "permission_denied", 0],
  ] as const)(
    "expires only invalid sessions: %s %s",
    async (status, code, events) => {
      const dispatchEvent = vi.fn();
      vi.stubGlobal("window", { dispatchEvent });
      fetchMock.mockResolvedValue(Response.json({ detail: code }, { status }));
      await expect(readRewrite(1)).rejects.toBeInstanceOf(LiveApiError);
      expect(dispatchEvent).toHaveBeenCalledTimes(events);
    },
  );
  it("sends original text and uses the server-issued submission ID", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        id: 3,
        status: "review",
        original_text: "Original",
        results: [{ provider: "azure_content_safety" }],
      }),
    );
    expect((await moderateText(" Original ")).id).toBe(3);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/api/v1/moderation/text",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ text: " Original " }),
        credentials: "include",
        cache: "no-store",
      }),
    );
  });
  it("persists decisions through their own endpoint and sends no original override", async () => {
    fetchMock.mockImplementation(async () => Response.json(view));
    await requestRewrite(1, "request-key");
    await decideRewrite(1, 2, "accept");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:8000/api/v1/moderation/rewrite",
      expect.objectContaining({
        body: JSON.stringify({ submission_id: 1, request_key: "request-key" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:8000/api/v1/moderation/1/rewrite/2/decision",
      expect.objectContaining({ body: JSON.stringify({ action: "accept" }) }),
    );
  });
  it("accepts empty and refused comparisons without invented text", () => {
    expect(rewriteViewSchema.safeParse({ ...view, latest: null }).success).toBe(
      true,
    );
    expect(
      rewriteViewSchema.safeParse({
        ...view,
        latest: {
          ...view.latest,
          rewrite_status: "rejected",
          rewritten_text: null,
          rewritten_scores: null,
          validation_passed: false,
        },
      }).success,
    ).toBe(true);
  });
  it.each([
    { validation_passed: false },
    { rewritten_scores: null },
    { rewritten_text: null },
    { rewrite_status: "pending_validation" },
    { rewritten_scores: { ...scores, hate: 1 } },
  ])("rejects unsafe or inconsistent evidence: %j", (changes) => {
    expect(
      rewriteViewSchema.safeParse({
        ...view,
        latest: { ...view.latest, ...changes },
      }).success,
    ).toBe(false);
  });
  it("rejects fake provider responses", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        id: 3,
        status: "review",
        original_text: "Original",
        results: [{ provider: "sample" }],
      }),
    );
    await expect(moderateText("Original")).rejects.toBeInstanceOf(LiveApiError);
  });
  it("does not expose provider error text", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { detail: "private-key-and-prompt", submission_id: 1 },
        { status: 503 },
      ),
    );
    await expect(readRewrite(1)).rejects.toMatchObject({
      status: 503,
      submissionId: 1,
    });
    expect(liveMessage("private-key-and-prompt")).not.toContain("private");
  });
  it("explains a missing deployment", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ detail: "openai_deployment_not_found" }, { status: 503 }),
    );
    await expect(requestRewrite(1, "key")).rejects.toThrow("deployment name");
  });
  it("preserves cancellation", async () => {
    const controller = new AbortController();
    const reason = new DOMException("Unmounted", "AbortError");
    controller.abort(reason);
    fetchMock.mockRejectedValue(reason);
    await expect(readRewrite(1, controller.signal)).rejects.toBe(reason);
  });
  it("uses longer bounded deadlines without changing health checks", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockImplementation(async () => Response.json(view));
    await readRewrite(1);
    await requestRewrite(1, "key");
    expect(timeout).toHaveBeenNthCalledWith(1, 10_000);
    expect(timeout).toHaveBeenNthCalledWith(2, 100_000);
  });
  it("does not retry paid requests automatically", async () => {
    fetchMock.mockRejectedValue(new Error("private transport detail"));
    await expect(requestRewrite(1, "key")).rejects.toThrow("Could not reach");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
