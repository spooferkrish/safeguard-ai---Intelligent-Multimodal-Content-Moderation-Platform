import { z } from "zod";

import { apiBaseUrl } from "@/lib/config";

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const score = z.number().int().min(0).max(7);
export const scoresSchema = z.object({
  hate: score,
  violence: score,
  "self-harm": score,
  sexual: score,
});
export type Scores = z.infer<typeof scoresSchema>;

const attemptSchema = z
  .object({
    id,
    rewrite_status: z.enum([
      "pending_validation",
      "validated",
      "rejected",
      "accepted",
      "failed",
    ]),
    rewritten_text: z.string().trim().min(1).max(5000).nullable(),
    rewritten_scores: scoresSchema.nullable(),
    validation_passed: z.boolean(),
    code: z.string(),
    model: z.string().nullable(),
    created_at: z.iso.datetime(),
  })
  .superRefine((value, ctx) => {
    if (
      (!value.validation_passed && value.rewritten_text !== null) ||
      (value.validation_passed &&
        (!value.rewritten_text || !value.rewritten_scores)) ||
      (["failed", "pending_validation"].includes(value.rewrite_status) &&
        value.validation_passed)
    ) {
      ctx.addIssue({ code: "custom", message: "Invalid validation evidence" });
    }
  });

export const rewriteViewSchema = z.object({
  prompt_shields_enabled: z.boolean().default(false),
  submission_id: id,
  submission_status: z.enum([
    "pending",
    "processing",
    "approved",
    "review",
    "blocked",
    "failed",
  ]),
  original_text: z.string().nullable(),
  original_scores: scoresSchema.nullable(),
  latest: attemptSchema.nullable(),
  eligible: z.boolean(),
  eligibility_reason: z.string().nullable(),
  attempts_remaining: z.number().int().min(0).max(3),
  configured: z.boolean(),
  can_request: z.boolean(),
  can_decide: z.boolean(),
});
export type RewriteView = z.infer<typeof rewriteViewSchema>;

const submissionSchema = z.object({
  id,
  status: z.enum([
    "pending",
    "processing",
    "approved",
    "review",
    "blocked",
    "failed",
  ]),
  original_text: z.string(),
  results: z
    .array(z.object({ provider: z.literal("azure_content_safety") }))
    .min(1),
});

const messages: Record<string, string> = {
  sexual_violence_threat:
    "Possible explicit threat of sexual violence. Automatic rewriting is unavailable.",
  language_requires_human_review:
    "This language requires human review. Automatic rewriting is unavailable.",
  context_requires_human_review:
    "A reviewer must assess the supplied context. Automatic rewriting is unavailable.",
  prompt_injection_detected:
    "Prompt Shields detected an instruction attack. No model request was made.",
  prompt_shields_unsupported:
    "Prompt Shields is unavailable for the configured resource. Rewriting was withheld.",
  invalid_shield_response:
    "Prompt Shields returned an invalid result. Rewriting was withheld.",
  moderation_rate_limited:
    "You reached the moderation limit. Wait one minute before submitting again.",
  rewrite_rate_limited:
    "You reached the rewrite limit. Wait 15 minutes before trying again.",
  image_pixel_limit: "Use an image with no more than 16 million pixels.",
  image_processor_busy: "Image processing is busy. Try again shortly.",
  request_body_timeout:
    "The upload took too long. Check your connection and try again.",
  authentication_required: "Your session has expired. Sign in again.",
  invalid_credentials: "The email or password is incorrect.",
  permission_denied: "Your account does not have permission for this action.",
  registration_conflict:
    "An account could not be created with those details. Try another username/email or sign in.",
  password_confirmation_failed: "The current password is incorrect.",
  account_changed: "Your account changed. Reload the page and try again.",
  google_already_linked: "This Google identity or account is already linked.",
  google_unavailable:
    "Google sign-in is temporarily unavailable. Try again shortly.",
  auth_rate_limited:
    "Too many sign-in or registration attempts. Try again in 15 minutes.",
  auth_busy: "Sign-in is busy. Try again shortly.",
  auth_not_configured: "Authentication is not configured on the backend.",
  rewrite_source_changed:
    "The original text or its moderation evidence changed. Submit it again for a fresh analysis.",
  connection_failed:
    "Could not reach the backend. Check that it is running, then refresh the saved status.",
  request_timeout:
    "The request timed out. Refresh the saved status before starting another attempt.",
  invalid_response:
    "The service returned an invalid response. Refresh the saved status.",
  already_safe: "This text has no flagged categories. A rewrite is not needed.",
  text_required: "Rewriting is available for text submissions only.",
  submission_not_eligible:
    "This submission is blocked or has not completed moderation. A rewrite is unavailable.",
  conservative_policy_refusal:
    "This content falls outside the conservative rewrite policy. Review the original context.",
  verified_moderation_required:
    "A completed, supported Azure moderation result is required.",
  harmful_or_ambiguous_intent:
    "A safe, legitimate communication intent could not be established. Rewriting is unavailable.",
  openai_refused:
    "The model declined this request. No suggestion is available.",
  openai_not_configured: "Azure OpenAI is not configured on the backend.",
  openai_deployment_not_found:
    "Azure could not find the configured deployment. Check the deployment name in Azure AI Foundry and backend/.env.",
  openai_credentials_rejected:
    "Azure rejected the OpenAI credentials. Check the backend configuration.",
  openai_request_rejected:
    "Azure rejected the model request. Check deployment and structured-output support.",
  openai_rate_limited:
    "Azure has reached its request limit. Wait before trying again.",
  openai_timeout:
    "Azure OpenAI timed out. Check the saved attempt before requesting another suggestion.",
  azure_timeout:
    "Safety validation timed out. The suggestion has been withheld.",
  azure_not_configured:
    "Azure Content Safety is not configured on the backend.",
  azure_credentials_rejected: "Azure rejected the Content Safety credentials.",
  azure_rate_limited:
    "Azure Content Safety has reached its request limit. Try again later.",
  azure_rejected_input:
    "Azure could not analyze this text. Review the input before trying again.",
  operator_not_configured: "The backend local operator needs to be configured.",
  policy_not_configured:
    "The backend moderation policy needs to be configured.",
  rewrite_pending:
    "Intent assessment, generation, and safety validation are in progress.",
  rewrite_in_progress:
    "A rewrite is already running. Refresh its saved status.",
  rewrite_attempt_limit:
    "All three rewrite attempts have been used for this submission.",
  rewrite_already_accepted:
    "You accepted this suggestion. Nothing has been published.",
  rewrite_accepted_by_user:
    "Suggestion accepted. The original moderation decision is unchanged.",
  rewrite_rejected_by_user:
    "Suggestion rejected. You can request another if attempts remain.",
  rewrite_validated:
    "Safety validation passed. Review the meaning before accepting.",
  rewrite_not_approved:
    "The suggestion did not pass the moderation policy and has been withheld.",
  rewrite_severity_increased:
    "A category score increased. The suggestion has been withheld.",
  rewrite_not_improved:
    "The suggestion did not reduce the flagged severity and has been withheld.",
  rewrite_unchanged: "The model did not produce a different suggestion.",
  rewrite_policy_changed:
    "The policy has changed. This suggestion cannot be accepted.",
  rewrite_not_current: "A newer attempt exists. Refresh the comparison.",
  validated_rewrite_required:
    "Only a current, validated suggestion can receive a decision.",
  interrupted_request:
    "This attempt was interrupted and recovered. No suggestion is available.",
};

export function liveMessage(code: string): string {
  return (
    messages[code] ??
    "The service could not complete this request. Refresh the saved status or try again later."
  );
}

export class LiveApiError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    readonly submissionId?: number,
  ) {
    super(liveMessage(code));
    this.name = "LiveApiError";
  }
}

export async function requestLive<T>(
  path: string,
  schema: z.ZodType<T>,
  options: {
    body?: unknown;
    signal?: AbortSignal;
    method?: "GET" | "POST" | "PATCH";
  } = {},
): Promise<T> {
  const timeout = AbortSignal.timeout(
    options.body === undefined ? 10_000 : 100_000,
  );
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeout])
    : timeout;
  try {
    const response = await fetch(apiBaseUrl + path, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      cache: "no-store",
      credentials: "include",
      signal,
      headers: {
        Accept: "application/json",
        ...(options.body === undefined || options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
      },
      body:
        options.body === undefined
          ? undefined
          : options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = z
        .object({ detail: z.string(), submission_id: id.optional() })
        .safeParse(body);
      const code = error.success ? error.data.detail : "request_failed";
      if (
        typeof window !== "undefined" &&
        response.status === 401 &&
        code !== "invalid_credentials"
      ) {
        window.dispatchEvent(new Event("auth:expired"));
      }
      throw new LiveApiError(
        error.success ? error.data.detail : "request_failed",
        response.status,
        error.success ? error.data.submission_id : undefined,
      );
    }
    const result = schema.safeParse(body);
    if (!result.success) throw new LiveApiError("invalid_response");
    return result.data;
  } catch (error) {
    if (options.signal?.aborted) throw options.signal.reason;
    if (error instanceof LiveApiError) throw error;
    throw new LiveApiError(
      timeout.aborted ? "request_timeout" : "connection_failed",
    );
  }
}

export const moderateText = (
  text: string,
  signal?: AbortSignal,
  metadata: { language?: "en" | "si" | "ta" | "und"; context?: string } = {},
) =>
  requestLive("/moderation/text", submissionSchema, {
    body: { text, ...metadata },
    signal,
  });
export const readRewrite = (submissionId: number, signal?: AbortSignal) =>
  requestLive(`/moderation/${submissionId}/rewrite`, rewriteViewSchema, {
    signal,
  });
export const requestRewrite = (
  submissionId: number,
  requestKey: string,
  signal?: AbortSignal,
) =>
  requestLive("/moderation/rewrite", rewriteViewSchema, {
    body: { submission_id: submissionId, request_key: requestKey },
    signal,
  });
export const decideRewrite = (
  submissionId: number,
  rewriteId: number,
  action: "accept" | "reject",
  signal?: AbortSignal,
) =>
  requestLive(
    `/moderation/${submissionId}/rewrite/${rewriteId}/decision`,
    rewriteViewSchema,
    { body: { action }, signal },
  );
