"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type CSSProperties } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { FilePlus2, Layers, ListChecks, ShieldCheck } from "lucide-react";
import type { z } from "zod";
import { DataState } from "@/components/live/data";
import {
  Chip,
  CountBadge,
  PageHero,
  Panel,
  PanelHeading,
  WorkspacePage,
} from "@/components/live/workspace-ui";
import ui from "@/components/live/workspace-ui.module.css";
import { Button } from "@/components/ui/button";
import { InputField, SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { categoryLabels } from "@/lib/moderation";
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
    <WorkspacePage>
      <PageHero
        title="Moderation policies"
        description="Publish complete versions. Existing moderation decisions retain their original policy snapshot."
        chips={
          <>
            <Chip icon={Layers}>Immutable versions</Chip>
            <Chip icon={ShieldCheck}>Azure severity thresholds</Chip>
            <Chip icon={ListChecks}>Custom phrase rules</Chip>
          </>
        }
      />
      <div className={ui.bodyStack}>
        {message && <Notice live>{message}</Notice>}
        {error && <Notice error>{error}</Notice>}
        <Panel index={0}>
          <PanelHeading
            icon={Layers}
            title="Stored versions"
            subtitle="Each version keeps the thresholds and custom rules used at decision time."
            aside={
              resource.data ? (
                <CountBadge>
                  {resource.data.length}{" "}
                  {resource.data.length === 1 ? "version" : "versions"}
                </CountBadge>
              ) : undefined
            }
          />
          <div className={ui.panelBody}>
            <DataState {...resource} />
            {resource.data && resource.data.length > 0 && (
              <div className={ui.versionList}>
                {resource.data.map((policy, index) => (
                  <article
                    className={ui.versionCard}
                    key={policy.version}
                    style={{ "--i": index } as CSSProperties}
                  >
                    <div className={ui.versionHeader}>
                      <div>
                        <h3 className={ui.versionTitle}>{policy.version}</h3>
                        <p className={ui.versionMeta}>
                          {policy.blocklist.length} custom phrase{" "}
                          {policy.blocklist.length === 1 ? "rule" : "rules"}
                        </p>
                      </div>
                      {policy.active ? (
                        <span className="status-badge status-approved">
                          Active
                        </span>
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
                    <div className={ui.thresholdRow}>
                      {categories.map((category) => (
                        <div className={ui.thresholdChip} key={category}>
                          <span>{categoryLabels[category]}</span>
                          <strong>
                            {policy.thresholds[category]?.review ?? "—"} /{" "}
                            {policy.thresholds[category]?.block ?? "—"}
                          </strong>
                        </div>
                      ))}
                    </div>
                    {policy.blocklist.length > 0 && (
                      <ul className={ui.phraseList}>
                        {policy.blocklist.map((rule) => (
                          <li className={ui.phraseChip} key={rule.phrase}>
                            <span>{rule.phrase}</span>
                            <span
                              className={ui.phraseAction}
                              data-action={
                                rule.action === "review" ? "review" : undefined
                              }
                            >
                              {rule.action === "blocked"
                                ? "Block"
                                : "Human review"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </Panel>
        <Panel index={1}>
          <form
            className={ui.bodyStack}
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
            <PanelHeading
              icon={FilePlus2}
              title="Publish a new version"
              subtitle="New versions activate immediately and apply only to future moderation decisions."
            />
            <InputField
              id="policy-version"
              label="Version name"
              {...register("version")}
              error={errors.version?.message}
            />
            <p className={ui.sectionHint}>
              For each category, choose the review threshold and the block
              threshold from 0 to 7. Azure currently returns 0, 2, 4, or 6.
            </p>
            <div className={ui.thresholdGrid}>
              {categories.map((category) => (
                <fieldset className={ui.thresholdCard} key={category}>
                  <legend>{categoryLabels[category]}</legend>
                  <InputField
                    id={`${category}-review`}
                    label={`${categoryLabels[category].toLowerCase()} review threshold`}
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
                    label={`${categoryLabels[category].toLowerCase()} block threshold`}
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
            <fieldset
              className={ui.formSection}
              disabled={isSubmitting || activating}
            >
              <legend className={ui.formSectionTitle}>
                Custom phrase rules
              </legend>
              <p className={ui.sectionHint}>
                Up to 50 literal phrases, 120 characters each. Matching ignores
                case and spacing. A rule can require review or block content; it
                never lowers Azure severity. Existing versions cannot be edited.
              </p>
              {rules.fields.map((rule, index) => (
                <div className={ui.ruleCard} key={rule.id}>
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
                  <Button
                    variant="secondary"
                    onClick={() => rules.remove(index)}
                  >
                    Remove phrase {index + 1}
                  </Button>
                </div>
              ))}
              <div>
                <Button
                  variant="secondary"
                  disabled={rules.fields.length >= 50}
                  onClick={() => rules.append({ phrase: "", action: "review" })}
                >
                  Add phrase rule
                </Button>
              </div>
            </fieldset>
            <div className={ui.formFooter}>
              <Button type="submit" disabled={isSubmitting || activating}>
                {isSubmitting ? "Publishing…" : "Publish and activate"}
              </Button>
            </div>
          </form>
        </Panel>
      </div>
    </WorkspacePage>
  );
}
