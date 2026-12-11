import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminPolicies } from "@/components/live/admin-policies";
import { LiveTextModeration } from "@/components/live/text-moderation";
import {
  ReviewComments,
  SubmissionSignals,
} from "@/components/live/submission";
import { submissionDetailSchema } from "@/services/workspace";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("rendered safety controls", () => {
  it("connects language and context labels to controls and explains review", () => {
    const html = renderToStaticMarkup(createElement(LiveTextModeration));
    expect(html).toContain('for="content-language"');
    expect(html).toContain('id="content-language"');
    expect(html).toContain('value="si"');
    expect(html).toContain('value="ta"');
    expect(html).toContain('for="content-context"');
    expect(html).toContain("it cannot override safety rules");
  });

  it("renders conservative language and duplicate notices and escapes context", () => {
    const html = renderToStaticMarkup(
      createElement(SubmissionSignals, {
        item: {
          language: "ta",
          context: "<script>alert(1)</script>",
          duplicate_detected: true,
        },
      }),
    );
    expect(html).toContain("Tamil");
    expect(html).toContain("language accuracy is not established");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("received its own moderation analysis");
  });

  it("omits notices when no signals are present", () => {
    const html = renderToStaticMarkup(
      createElement(SubmissionSignals, {
        item: { language: "en", context: null, duplicate_detected: false },
      }),
    );
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain("human review");
  });

  it("renders policy constraints and uses a non-submit add button", () => {
    const html = renderToStaticMarkup(createElement(AdminPolicies));
    expect(html).toContain("Custom phrase rules");
    expect(html).toContain("it never lowers Azure severity");
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Add phrase rule/);
  });

  it("shows feedback with owner-visible human history and escapes comments", () => {
    const item = submissionDetailSchema.parse({
      id: 1,
      user_id: 1,
      content_type: "text",
      status: "approved",
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
      original_text: "Example",
      image_available: false,
      results: [],
      decisions: [],
      rewrites: [],
      review_actions: [
        {
          id: 1,
          moderator_id: 2,
          action: "approve",
          comments: "<img src=x onerror=alert(1)>",
          feedback: ["false_positive"],
          created_at: "2026-12-11T00:00:00Z",
        },
      ],
    });
    const html = renderToStaticMarkup(createElement(ReviewComments, { item }));
    expect(html).toContain("Possible false positive");
    expect(html).toContain("&lt;img");
    expect(html).not.toContain("<img");
  });
});
