"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import {
  categories,
  categoryLabels,
  policySchema,
  severityLevels,
  type Policy,
} from "@/lib/preview/schema";

export function PolicySettings() {
  const { workspace, act } = useWorkspace();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Policy>({
    resolver: zodResolver(policySchema),
    defaultValues: workspace.policy,
  });
  return (
    <>
      <PageHeading
        title="Moderation policies"
        description="Explore the controls a future policy engine will use."
      />
      <div className="stack">
        <Notice>
          Preview settings do not run moderation or change existing sample
          outcomes.
        </Notice>
        <form
          className="stack"
          onSubmit={handleSubmit((policy) =>
            act(
              { type: "save-policy", policy },
              "Sample policy settings saved for this preview. Existing sample outcomes are unchanged.",
            ),
          )}
        >
          <section className="settings-section">
            <div className="settings-description">
              <h2>Category thresholds</h2>
              <p>
                Illustrative severity thresholds for the four categories. None
                represents a disabled sample threshold.
              </p>
            </div>
            <div className="glass panel stack">
              {categories.map((category) => (
                <div className="field" key={category}>
                  <label htmlFor={`threshold-${category}`}>
                    {categoryLabels[category]}
                  </label>
                  <select
                    className="select"
                    id={`threshold-${category}`}
                    {...register(`thresholds.${category}`)}
                  >
                    {severityLevels.map((level) => (
                      <option key={level} value={level}>
                        {level[0].toUpperCase() + level.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
          <section className="settings-section">
            <div className="settings-description">
              <h2>Human review</h2>
              <p>Keep people involved when context or policy requires it.</p>
            </div>
            <div className="glass panel stack">
              <label className="checkbox-label">
                <input type="checkbox" {...register("requireHumanReview")} />
                Require human review for flagged content
              </label>
              <p className="small muted">
                This checkbox changes the sample policy form only. It does not
                authorize publication or bypass safety checks.
              </p>
              <Button type="submit" disabled={isSubmitting}>
                Save preview policy
              </Button>
            </div>
          </section>
        </form>
      </div>
    </>
  );
}
