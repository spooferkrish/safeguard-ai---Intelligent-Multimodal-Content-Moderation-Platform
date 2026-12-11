"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import type { z } from "zod";
import { DataState } from "@/components/live/data";
import { Button } from "@/components/ui/button";
import { InputField, SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { useLiveQuery } from "@/hooks/use-live-query";
import {
  categories,
  policyListSchema,
  policyReplySchema,
  policySchema,
} from "@/services/admin";
import { requestLive } from "@/services/live-moderation";

export function AdminPolicies() {
  const resource = useLiveQuery("/admin/policies", policyListSchema);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [activating, setActivating] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof policySchema>>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      version: "",
      blocklist: [],
      thresholds: {
        hate: { review: 4, block: 6 },
        violence: { review: 4, block: 6 },
        "self-harm": { review: 4, block: 6 },
        sexual: { review: 4, block: 6 },
      },
    },
  });
  const rules = useFieldArray({ control, name: "blocklist" });
  return (
    <>
      <PageHeading
        title="Moderation policies"
        description="Publish complete versions. Existing moderation decisions retain their original policy snapshot."
      />
      <div className="stack">
        {message && <Notice live>{message}</Notice>}
        {error && <Notice error>{error}</Notice>}
        <section className="glass panel stack">
          <h2 className="section-title">Stored versions</h2>
          <DataState {...resource} />
          {resource.data?.map((policy) => (
            <div className="section-heading wrap" key={policy.version}>
              <div>
                <h3>{policy.version}</h3>
                <p className="muted small">
                  {categories
                    .map(
                      (category) =>
                        `${category}: ${policy.thresholds[category]?.review ?? "—"} / ${policy.thresholds[category]?.block ?? "—"}`,
                    )
                    .join(" · ")}
                </p>
                <p className="muted small">
                  {policy.blocklist.length} custom phrase rules
                </p>
                {policy.blocklist.length > 0 && (
                  <ul>
                    {policy.blocklist.map((rule) => (
                      <li key={rule.phrase}>
                        {rule.phrase} —{" "}
                        {rule.action === "blocked" ? "Block" : "Human review"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {policy.active ? (
                <span className="status-badge status-approved">Active</span>
              ) : (
                <Button
                  variant="secondary"
                  disabled={activating || isSubmitting}
                  onClick={async () => {
                    setActivating(true);
                    setError("");
                    setMessage("");
                    try {
                      await requestLive(
                        `/admin/policies/${encodeURIComponent(policy.version)}/activate`,
                        policyReplySchema,
                        { body: {} },
                      );
                      setMessage(`Activated ${policy.version}.`);
                      resource.reload();
                    } catch (failure) {
                      setError(
                        failure instanceof Error
                          ? failure.message
                          : "Could not activate the version.",
                      );
                    } finally {
                      setActivating(false);
                    }
                  }}
                >
                  Activate version
                </Button>
              )}
            </div>
          ))}
        </section>
        <form
          className="glass panel stack"
          noValidate
          onSubmit={(event) =>
            void handleSubmit(async (values) => {
              setError("");
              setMessage("");
              if (
                resource.data?.some(
                  (policy) => policy.version === values.version,
                )
              ) {
                setError("That version already exists. Choose a new name.");
                return;
              }
              try {
                await requestLive("/admin/policies", policyReplySchema, {
                  body: values,
                });
                setMessage(`Published and activated ${values.version}.`);
                resetField("version");
                resource.reload();
              } catch (failure) {
                setError(
                  failure instanceof Error
                    ? failure.message
                    : "Could not publish the policy.",
                );
              }
            })(event)
          }
        >
          <h2 className="section-title">Publish a new version</h2>
          <InputField
            id="policy-version"
            label="Version name"
            {...register("version")}
            error={errors.version?.message}
          />
          <p className="muted">
            For each category, choose the review threshold and the block
            threshold from 0 to 7. Azure currently returns 0, 2, 4, or 6.
          </p>
          <div className="live-policy-grid">
            {categories.map((category) => (
              <fieldset className="stack" key={category}>
                <legend>{category}</legend>
                <InputField
                  id={`${category}-review`}
                  label={`${category} review threshold`}
                  type="number"
                  min={0}
                  max={7}
                  {...register(`thresholds.${category}.review`, {
                    valueAsNumber: true,
                  })}
                  error={errors.thresholds?.[category]?.review?.message}
                />
                <InputField
                  id={`${category}-block`}
                  label={`${category} block threshold`}
                  type="number"
                  min={0}
                  max={7}
                  {...register(`thresholds.${category}.block`, {
                    valueAsNumber: true,
                  })}
                  error={errors.thresholds?.[category]?.block?.message}
                />
              </fieldset>
            ))}
          </div>
          <fieldset className="stack" disabled={isSubmitting || activating}>
            <legend>Custom phrase rules</legend>
            <p className="muted small">
              Up to 50 literal phrases, 120 characters each. Matching ignores
              case and spacing. A rule can require review or block content; it
              never lowers Azure severity. Existing versions cannot be edited.
            </p>
            {rules.fields.map((rule, index) => (
              <div className="stack policy-evidence" key={rule.id}>
                <InputField
                  id={`rule-${index}-phrase`}
                  label={`Phrase ${index + 1}`}
                  {...register(`blocklist.${index}.phrase`)}
                  error={errors.blocklist?.[index]?.phrase?.message}
                />
                <SelectField
                  id={`rule-${index}-action`}
                  label={`Action for phrase ${index + 1}`}
                  {...register(`blocklist.${index}.action`)}
                >
                  <option value="review">Human review</option>
                  <option value="blocked">Block</option>
                </SelectField>
                <Button variant="secondary" onClick={() => rules.remove(index)}>
                  Remove phrase {index + 1}
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              disabled={rules.fields.length >= 50}
              onClick={() => rules.append({ phrase: "", action: "review" })}
            >
              Add phrase rule
            </Button>
          </fieldset>
          <Button type="submit" disabled={isSubmitting || activating}>
            {isSubmitting ? "Publishing…" : "Publish and activate"}
          </Button>
        </form>
      </div>
    </>
  );
}
