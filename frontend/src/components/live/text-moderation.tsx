"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { SelectField } from "@/components/ui/field";
import { PageHeading } from "@/components/workspace/page-heading";
import { textSubmissionSchema } from "@/lib/forms";
import { LiveApiError, moderateText } from "@/services/live-moderation";

const schema = textSubmissionSchema.extend({
  language: z.enum(["en", "si", "ta", "und"]),
  context: z
    .string()
    .max(1000, "Use no more than 1,000 characters.")
    .refine((value) => !value.includes("\0"), "Remove null characters."),
  content: textSubmissionSchema.shape.content.refine(
    (value) => !value.includes("\0"),
    "Remove null characters before submitting.",
  ),
});

export function LiveTextModeration() {
  const router = useRouter();
  const controller = useRef<AbortController | null>(null);
  const [failure, setFailure] = useState<LiveApiError | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { content: "", language: "en", context: "" },
  });
  const content = useWatch({ control, name: "content" });
  useEffect(() => () => controller.current?.abort(), []);

  return (
    <>
      <PageHeading
        title="Live text moderation"
        description="Analyze your text, then explore a safer alternative when the rewrite policy permits."
      />
      <div className="two-column canvas-columns text-work">
        <section className="glass panel stack">
          <div className="section-heading">
            <h2 className="section-title">Start with your text</h2>
            <span className="preview-badge">Azure Content Safety</span>
          </div>
          <form
            className="stack"
            noValidate
            aria-busy={isSubmitting}
            onSubmit={(event) =>
              void handleSubmit(async ({ content, language, context }) => {
                setFailure(null);
                const current = new AbortController();
                controller.current = current;
                try {
                  const result = await moderateText(content, current.signal, {
                    language,
                    context,
                  });
                  if (!current.signal.aborted)
                    router.push(`/live/submissions/${result.id}`);
                } catch (error) {
                  if (!current.signal.aborted)
                    setFailure(
                      error instanceof LiveApiError
                        ? error
                        : new LiveApiError("request_failed"),
                    );
                }
              })(event)
            }
          >
            <div className="field">
              <label htmlFor="live-text">Content to analyze</label>
              <textarea
                id="live-text"
                className="textarea editor-area"
                placeholder="Write or paste the message you want to review…"
                {...register("content", { onChange: () => setFailure(null) })}
                readOnly={isSubmitting}
                aria-invalid={Boolean(errors.content)}
                aria-describedby={
                  errors.content
                    ? "live-text-limit live-text-error"
                    : "live-text-limit"
                }
              />
              <div className="character-count" id="live-text-limit">
                <span>Sent to Azure and saved locally.</span>
                <span className="number">
                  {Array.from(content).length.toLocaleString()} / 5,000
                </span>
              </div>
              {errors.content && (
                <p className="field-error" role="alert" id="live-text-error">
                  {errors.content.message}
                </p>
              )}
            </div>
            <SelectField
              id="content-language"
              label="Content language"
              disabled={isSubmitting}
              {...register("language")}
              aria-describedby="language-guidance"
            >
              <option value="en">English</option>
              <option value="si">Sinhala</option>
              <option value="ta">Tamil</option>
              <option value="und">Mixed or unsure</option>
            </SelectField>
            <p id="language-guidance" className="muted small">
              Sinhala, Tamil, mixed, and uncertain text require human review.
              Choose the original language even when using Latin letters.
              Language accuracy has not been established.
            </p>
            <div className="field">
              <label htmlFor="content-context">
                Context for the reviewer (optional)
              </label>
              <textarea
                id="content-context"
                className="textarea"
                rows={3}
                readOnly={isSubmitting}
                {...register("context")}
                aria-invalid={Boolean(errors.context)}
                aria-describedby={`context-guidance${errors.context ? " context-error" : ""}`}
              />
              <p id="context-guidance" className="muted small">
                Up to 1,000 characters. Providing context requires human review;
                it cannot override safety rules.
              </p>
              {errors.context && (
                <p id="context-error" role="alert" className="field-error">
                  {errors.context.message}
                </p>
              )}
            </div>
            <div className="form-footer">
              <Button
                variant="secondary"
                disabled={isSubmitting}
                onClick={() => {
                  reset();
                  setFailure(null);
                }}
              >
                Clear text
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <LoaderCircle
                      size={16}
                      className="spin"
                      aria-hidden="true"
                    />
                    Analyzing text…
                  </>
                ) : (
                  "Analyze text"
                )}
              </Button>
            </div>
            {isSubmitting && (
              <Notice live>
                Analyzing four content categories. Your original text will be
                preserved.
              </Notice>
            )}
            {failure && (
              <Notice error>
                {failure.message}
                {failure.submissionId && (
                  <>
                    {" "}
                    <Link
                      className="text-link"
                      href={`/live/submissions/${failure.submissionId}`}
                    >
                      View saved submission
                    </Link>
                  </>
                )}
              </Notice>
            )}
          </form>
        </section>
        <aside className="glass panel stack">
          <h2 className="section-title">From analysis to a decision</h2>
          <ol className="live-process">
            <li>
              Review Azure’s scores for hate, violence, self-harm, and sexual
              content.
            </li>
            <li>
              Eligible complaints and feedback can receive a respectful
              alternative.
            </li>
            <li>
              Every alternative is analyzed again before you can see or accept
              it.
            </li>
          </ol>
          <Notice>
            Threats, harmful intent, high-severity content, and uncertain cases
            are outside the rewrite policy.
          </Notice>
          <p className="muted">
            Accepting a suggestion records your choice. It does not publish text
            or approve the original submission.
          </p>
        </aside>
      </div>
    </>
  );
}
