"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useIdentity } from "@/components/auth/session";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { credentialPasswordSchema, identitySchema } from "@/lib/auth";
import {
  googleMessages,
  linkGoogle,
  providersSchema,
  updateGoogleProfile,
  updateProfile,
} from "@/services/auth";
import { useLiveQuery } from "@/hooks/use-live-query";

export function LiveProfile({ googleError }: { googleError?: string }) {
  const { user, endSession } = useIdentity();
  const schema = identitySchema.extend({
    currentPassword: user.has_password ? credentialPasswordSchema : z.string(),
  });
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      username: user.username,
      email: user.email,
      currentPassword: "",
    },
  });
  return (
    <>
      <PageHeading
        title="Your profile"
        description="Keep your account details current. Your role is assigned by an administrator."
      />
      {googleError && (
        <Notice error>
          {googleMessages[googleError] ??
            "Google confirmation could not complete. Try again."}
        </Notice>
      )}
      <form
        className="glass panel stack live-profile"
        noValidate
        onSubmit={(event) =>
          void handleSubmit(async (values) => {
            setError("");
            try {
              if (!user.has_password) {
                const result = await updateGoogleProfile(values.username);
                window.location.assign(result.authorization_url);
                return;
              }
              await updateProfile(
                values.username,
                values.email,
                values.currentPassword,
              );
              endSession("/login?updated=1");
            } catch (failure) {
              setError(
                failure instanceof Error
                  ? failure.message
                  : "Could not update your profile.",
              );
            } finally {
              resetField("currentPassword");
            }
          })(event)
        }
      >
        <InputField
          id="profile-username"
          label="Username"
          autoComplete="username"
          {...register("username")}
          error={errors.username?.message}
        />
        <InputField
          id="profile-email"
          label="Email address"
          type="email"
          autoComplete="email"
          readOnly={!user.has_password}
          {...register("email")}
          error={errors.email?.message}
        />
        <InputField
          id="profile-role"
          label="Account role"
          readOnly
          value={user.role}
        />
        {user.has_password && (
          <InputField
            id="profile-current-password"
            label="Current password"
            type="password"
            autoComplete="current-password"
            {...register("currentPassword")}
            error={errors.currentPassword?.message}
          />
        )}
        <Notice>
          {user.has_password
            ? "Saving changes signs out all sessions. Sign in again using your updated email."
            : "Confirm your username change with Google. Saving signs out all sessions. Your sign-in email is read-only for Google accounts."}
        </Notice>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving…"
            : user.has_password
              ? "Save profile"
              : "Confirm changes with Google"}
        </Button>
        {error && <Notice error>{error}</Notice>}
      </form>
      <GoogleLinkPanel />
    </>
  );
}

function GoogleLinkPanel() {
  const { user } = useIdentity();
  const { data } = useLiveQuery("/auth/providers", providersSchema);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user.google_linked)
    return (
      <section className="glass panel stack">
        <h2>Google account</h2>
        <p>Google is linked. You can use Google to sign in to this account.</p>
      </section>
    );
  if (!data?.google_enabled || !user.has_password) return null;
  return (
    <form
      className="glass panel stack live-profile"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          const result = await linkGoogle(password);
          window.location.assign(result.authorization_url);
        } catch (failure) {
          setError(
            failure instanceof Error
              ? failure.message
              : "Google linking could not start.",
          );
        } finally {
          setPassword("");
          setBusy(false);
        }
      }}
    >
      <h2>Link your Google account</h2>
      <p>
        Confirm your password, then choose the Google account with the same
        email.
      </p>
      <InputField
        id="google-link-password"
        label="Confirm password to link Google"
        type="password"
        autoComplete="current-password"
        required
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <Button type="submit" disabled={busy}>
        {busy ? "Opening Google…" : "Link Google account"}
      </Button>
      {error && <Notice error>{error}</Notice>}
    </form>
  );
}
