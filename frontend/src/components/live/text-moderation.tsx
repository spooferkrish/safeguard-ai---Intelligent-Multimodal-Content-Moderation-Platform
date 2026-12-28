"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowUpRight,
  FilePenLine,
  Pencil,
  Check,
  Search,
  LoaderCircle,
  ScanText,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { SelectField } from "@/components/ui/field";
import {
  Chip,
  PageHero,
  Panel,
  PanelHeading,
  WorkspacePage,
} from "./workspace-ui";
import ui from "./workspace-ui.module.css";
import styles from "./text-moderation.module.css";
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

const reviewSteps = [
  {
    label: "Scores",
    title: "Check the scores",
    detail: "Review scores for hate, violence, self-harm, and sexual content.",
    tool: Search,
  },
  {
    label: "Rewrite",
    title: "Explore a rewrite",
    detail: "Eligible feedback can receive a safer rewrite.",
    tool: Pencil,
  },
  {
    label: "Decision",
    title: "Make your decision",
    detail:
      "Rewrites are checked again. Accepting one records your choice; it does not publish it or approve the original.",
    tool: Check,
  },
];

function ReviewGuide() {
  const [step, setStep] = useState(0);
  const { title, detail, tool: Tool } = reviewSteps[step];
  return (
    <Panel index={1} className={styles.guide}>
      <PanelHeading
        icon={ScanText}
        title="Review guide"
        subtitle="How saved evidence becomes a decision."
      />
      <div className={styles.guideBody}>
        <div className={styles.stage} data-step={step} aria-hidden="true">
          <div className={styles.registration} />
          <div className={styles.folio} key={step}>
            <div className={styles.backSheet} />
            <div className={styles.sheet}>
              <span className={styles.initial}>Aa</span>
              <i />
              <i />
              <i />
              <i />
              <span className={styles.mark} />
            </div>
            <div className={styles.instrument}>
              <Tool size={38} strokeWidth={1.65} />
            </div>
          </div>
        </div>
        <div
          className={styles.selector}
          role="group"
          aria-label="Review guide steps"
        >
          {reviewSteps.map(({ label }, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={step === index}
              aria-controls="guide-step"
              onClick={() => setStep(index)}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          id="guide-step"
          className={styles.explanation}
          aria-live="polite"
          aria-atomic="true"
        >
          <div key={step}>
            <h3>{title}</h3>
            <p>{detail}</p>
          </div>
        </div>
        <div className={styles.policy}>
          <ShieldCheck size={18} aria-hidden="true" />
          <p>
            Threats, harmful intent, high-severity content, and uncertain cases
            are outside the rewrite policy.
          </p>
        </div>
      </div>
    </Panel>
  );
}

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
  const characterCount = Array.from(content).length;
  useEffect(() => () => controller.current?.abort(), []);

  return (
    <WorkspacePage>
      <PageHero
        title="Live text moderation"
        description="Check your text for harmful content, then review the result."
        chips={
          <>
            <Chip icon={ShieldCheck}>Azure Content Safety</Chip>
            <Chip live>Original text saved</Chip>
          </>
        }
      />
      <div className={styles.columns}>
        <Panel index={0} className={styles.editor}>
          <PanelHeading
            icon={FilePenLine}
            title="Text editor"
            subtitle="Check four safety categories before saving your original text."
            aside={
              <div className={styles.draftMark} aria-hidden="true">
                <span>Aa</span>
                <div>
                  {Array.from({ length: 5 }, (_, i) => (
                    <i
                      key={i}
                      style={{
                        transform: `scaleX(${0.16 + 0.84 * Math.min(1, Math.max(0, characterCount - i * 18) / 18)})`,
                      }}
                    />
                  ))}
                </div>
              </div>
            }
          />
          <form
            className={ui.panelBody}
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
              <div className={styles.writingSurface}>
                <textarea
                  id="live-text"
                  className={`textarea ${styles.canvas}`}
                  placeholder="Write or paste your text…"
                  {...register("content", { onChange: () => setFailure(null) })}
                  readOnly={isSubmitting}
                  aria-invalid={Boolean(errors.content)}
                  aria-describedby={
                    errors.content
                      ? "live-text-limit live-text-error"
                      : "live-text-limit"
                  }
                />
                {isSubmitting && (
                  <div className={styles.scan} aria-hidden="true" />
                )}
              </div>
              <div className="character-count" id="live-text-limit">
                <span>Analyzed by Azure. Saved locally.</span>
                <span className="number">
                  {characterCount.toLocaleString()} / 5,000
                </span>
              </div>
              <div aria-hidden="true" className={styles.meter}>
                <span
                  style={{
                    transform: `scaleX(${Math.min(characterCount / 5000, 1)})`,
                  }}
                />
              </div>
              {errors.content && (
                <p className="field-error" role="alert" id="live-text-error">
                  {errors.content.message}
                </p>
              )}
            </div>
            <div className={styles.optionGroup}>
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
              <p id="language-guidance" className={styles.hint}>
                Choose the original language, even in Latin letters. Sinhala,
                Tamil, mixed, or uncertain text needs human review; accuracy is
                unverified.
              </p>
            </div>
            <div className="field">
              <label htmlFor="content-context">
                Context for the reviewer{" "}
                <span className={styles.optional}>(optional)</span>
              </label>
              <textarea
                id="content-context"
                className={`textarea ${styles.context}`}
                rows={2}
                readOnly={isSubmitting}
                {...register("context")}
                aria-invalid={Boolean(errors.context)}
                aria-describedby={`context-guidance${errors.context ? " context-error" : ""}`}
              />
              <p id="context-guidance" className={styles.hint}>
                1,000 characters max. Context requires human review; it cannot
                override safety rules.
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
                  <>
                    Analyze text <ArrowUpRight size={16} aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
            {isSubmitting && (
              <Notice live>
                Checking four safety categories. Your original text is saved.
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
        </Panel>
        <ReviewGuide />
      </div>
    </WorkspacePage>
  );
}
