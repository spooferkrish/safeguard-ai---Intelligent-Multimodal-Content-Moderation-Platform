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
import { identitySchema } from "@/lib/auth";
import { updateProfile } from "@/services/auth";

const schema = identitySchema.extend({
  currentPassword: z.string().min(1, "Confirm your current password.").max(128),
});
export function LiveProfile() {
  const { user, endSession } = useIdentity();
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
      <form
        className="glass panel stack live-profile"
        noValidate
        onSubmit={(event) =>
          void handleSubmit(async (values) => {
            setError("");
            try {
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
          {...register("email")}
          error={errors.email?.message}
        />
        <InputField
          id="profile-role"
          label="Account role"
          readOnly
          value={user.role}
        />
        <InputField
          id="profile-current-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          {...register("currentPassword")}
          error={errors.currentPassword?.message}
        />
        <Notice>
          Saving changes signs out all sessions. Sign in again using your
          updated email.
        </Notice>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save profile"}
        </Button>
        {error && <Notice error>{error}</Notice>}
      </form>
    </>
  );
}
