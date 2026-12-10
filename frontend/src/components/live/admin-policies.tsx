"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { DataState } from "@/components/live/data";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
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
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof policySchema>>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      version: "",
      thresholds: {
        hate: { review: 4, block: 6 },
        violence: { review: 4, block: 6 },
        "self-harm": { review: 4, block: 6 },
        sexual: { review: 4, block: 6 },
      },
    },
  });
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
          <Button type="submit" disabled={isSubmitting || activating}>
            {isSubmitting ? "Publishing…" : "Publish and activate"}
          </Button>
        </form>
      </div>
    </>
  );
}
