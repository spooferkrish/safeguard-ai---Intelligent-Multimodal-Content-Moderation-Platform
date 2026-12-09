"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";

import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { profileSchema, type Profile } from "@/lib/preview/schema";

export function AccountSettings() {
  const { workspace, act } = useWorkspace();
  const { resolvedTheme, setTheme } = useTheme();
  const schema = profileSchema.superRefine((values, context) => {
    if (
      workspace.users.some(
        (user) =>
          user.id !== values.userId &&
          user.email.toLowerCase() === values.email.toLowerCase(),
      )
    )
      context.addIssue({
        code: "custom",
        path: ["email"],
        message: "That email already belongs to another sample user.",
      });
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Profile>({
    resolver: zodResolver(schema),
    defaultValues: workspace.profile,
  });
  return (
    <>
      <PageHeading
        title="Profile and account"
        description="Personalize your sample profile and choose an appearance that feels right."
      />
      <div className="stack">
        <form
          className="settings-section"
          noValidate
          onSubmit={handleSubmit((profile) =>
            act(
              { type: "save-profile", profile },
              "Sample profile saved for this preview.",
            ),
          )}
        >
          <div className="settings-description">
            <h2>Your profile</h2>
            <p>
              Use fictional details. Profile edits update the sample account and
              its user-list entry.
            </p>
          </div>
          <div className="glass panel stack">
            <input type="hidden" {...register("userId")} />
            <InputField
              id="profile-name"
              label="Display name"
              {...register("name")}
              error={errors.name?.message}
            />
            <InputField
              id="profile-email"
              label="Email address"
              type="email"
              {...register("email")}
              error={errors.email?.message}
            />
            <label className="checkbox-label">
              <input type="checkbox" {...register("notifications")} />
              Enable sample notification preference
            </label>
            <Button type="submit" disabled={isSubmitting}>
              Save preview profile
            </Button>
          </div>
        </form>
        <section className="settings-section">
          <div className="settings-description">
            <h2>Appearance</h2>
            <p>
              Your theme is saved on this device. Workspace business edits
              remain temporary.
            </p>
          </div>
          <div className="glass panel stack">
            <div className="row wrap">
              <Button
                variant={resolvedTheme === "light" ? "primary" : "secondary"}
                aria-pressed={resolvedTheme === "light"}
                onClick={() => setTheme("light")}
              >
                <Sun size={18} />
                Light appearance
              </Button>
              <Button
                variant={resolvedTheme === "dark" ? "primary" : "secondary"}
                aria-pressed={resolvedTheme === "dark"}
                onClick={() => setTheme("dark")}
              >
                <Moon size={18} />
                Dark appearance
              </Button>
            </div>
            <p className="small muted">
              Both themes support keyboard focus, reduced motion and readable
              content.
            </p>
          </div>
        </section>
        <section className="settings-section">
          <div className="settings-description">
            <h2>Account security</h2>
            <p>
              Real account services will be connected in the authentication
              phase.
            </p>
          </div>
          <div className="glass panel stack">
            <Notice>
              This preview creates no session and stores no passwords.
            </Notice>
            <div>
              <h3>Password recovery</h3>
              <p className="muted" style={{ marginTop: 8 }}>
                You can explore the reset form. It does not send an email.
              </p>
            </div>
            <Link className="text-link" href="/forgot-password">
              View password recovery
            </Link>
            <div className="security-row">
              <div>
                <h3>Permission enforcement</h3>
                <p className="small muted">Sample roles demonstrate UI only.</p>
              </div>
              <span className="preview-badge">Not connected</span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
