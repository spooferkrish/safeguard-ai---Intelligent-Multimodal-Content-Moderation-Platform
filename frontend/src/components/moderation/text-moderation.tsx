"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { OutcomeBadge } from "@/components/moderation/evidence";
import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { textSubmissionSchema } from "@/lib/forms";

export function TextModeration() {
  const { workspace } = useWorkspace();
  const scenarios = workspace.submissions.filter(
    (item) =>
      item.type === "text" &&
      ["SG-1001", "SG-1002", "SG-1003"].includes(item.id),
  );
  const [selected, setSelected] = useState("SG-1002");
  const [message, setMessage] = useState("");
  const {
    register,
    control,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<z.infer<typeof textSubmissionSchema>>({
    resolver: zodResolver(textSubmissionSchema),
    defaultValues: { content: "" },
  });
  const content = useWatch({ control, name: "content" });
  const chosen = scenarios.find((item) => item.id === selected);
  function selectScenario(id: string) {
    const item = scenarios.find((item) => item.id === id);
    if (!item) return;
    setSelected(id);
    setValue("content", item.content, { shouldValidate: true });
    setMessage("");
  }
  return (
    <>
      <PageHeading title="Text moderation" />
      <div className="two-column canvas-columns text-work">
        <section className="glass panel">
          <div className="section-heading">
            <h2 className="section-title">Start with your text</h2>
            <span className="preview-badge">Not analyzed</span>
          </div>
          <form
            className="stack"
            noValidate
            onSubmit={handleSubmit(() =>
              setMessage(
                "Your text is prepared locally. It has not been analyzed or sent anywhere. Use a sample result to explore the next step.",
              ),
            )}
          >
            <div className="field">
              <label htmlFor="moderation-text">Content to prepare</label>
              <textarea
                id="moderation-text"
                className="textarea editor-area"
                placeholder="Write or paste the content you want to prepare…"
                {...register("content", { onChange: () => setMessage("") })}
                aria-invalid={Boolean(errors.content)}
                aria-describedby={
                  errors.content ? "text-limit text-error" : "text-limit"
                }
              />
              <div className="character-count" id="text-limit">
                <span>Your text stays in this browser.</span>
                <span className="number">
                  {Array.from(content).length.toLocaleString()} / 5,000
                </span>
              </div>
              {errors.content && (
                <p className="field-error" role="alert" id="text-error">
                  {errors.content.message}
                </p>
              )}
            </div>
            <div className="form-footer">
              <Button
                variant="secondary"
                onClick={() => {
                  setValue("content", "");
                  clearErrors();
                  setMessage("");
                }}
              >
                Clear text
              </Button>
              <Button type="submit">Prepare text</Button>
            </div>
            {message && <Notice live>{message}</Notice>}
          </form>
        </section>
        <aside className="glass panel stack">
          <div>
            <h2 className="section-title">Try a sample scenario</h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Choose an example to explore an outcome. These are fixtures, not
              AI results.
            </p>
          </div>
          {scenarios.length ? (
            <div className="scenario-options">
              {scenarios.map((item) => (
                <button
                  key={item.id}
                  className="scenario-option"
                  type="button"
                  aria-pressed={selected === item.id}
                  onClick={() => selectScenario(item.id)}
                >
                  <span>
                    {item.title}
                    <small>{item.id} · text</small>
                  </span>
                  <OutcomeBadge outcome={item.outcome} />
                </button>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No sample scenarios"
              description="Reset the preview to reload the sample workspace."
            />
          )}
          <Notice>
            Custom text never receives an invented score. Sample results show
            their own original content.
          </Notice>
          {chosen && (
            <Link
              aria-label="View selected sample result"
              className="button button-secondary"
              href={`/submissions/${chosen.id}`}
            >
              <ArrowUpRight size={16} aria-hidden="true" /> View selected sample
              result <small>{chosen.id}</small>
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}
