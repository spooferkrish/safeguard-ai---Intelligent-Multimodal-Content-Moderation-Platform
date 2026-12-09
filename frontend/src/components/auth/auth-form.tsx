"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { authFormSchema, type AuthMode } from "@/lib/forms";

const copy = {
  login: {
    heading: "A considered place to return.",
    description: "Keep content, context, and the next decision together.",
    title: "Sign in",
    action: "Sign in",
  },
  register: {
    heading: "Make room for better decisions.",
    description:
      "Explore a workspace designed around content and the people reviewing it.",
    title: "Create an account",
    action: "Create account",
  },
  forgot: {
    heading: "A way back to your workspace.",
    description:
      "Password recovery will be available when account services are connected.",
    title: "Reset your password",
    action: "Request reset",
  },
};

export function AuthForm({ mode }: { mode: AuthMode }) {
  const [message, setMessage] = useState("");
  const content = copy[mode];
  const schema = authFormSchema(mode);
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  function submit() {
    setMessage(
      mode === "forgot"
        ? "Sample reset form checked. No email was sent."
        : mode === "register"
          ? "Sample registration checked. No account was created. You can explore the sample workspace."
          : "Sample sign-in checked. No session was created. You can explore the sample workspace.",
    );
    resetField("password");
    resetField("confirmPassword");
  }
  return (
    <section className="auth-page">
      <div className="auth-intro">
        <span className="row muted">
          <ShieldCheck size={20} />
          SafeGuard AI
        </span>
        <h1 style={{ marginTop: 24 }}>{content.heading}</h1>
        <p>{content.description}</p>
        <p className="notice" style={{ marginTop: 28 }}>
          Interactive preview. Use fictional details; no credentials are sent or
          stored.
        </p>
      </div>
      <div className="auth-card glass">
        <h2>{content.title}</h2>
        <p>
          {mode === "forgot"
            ? "Check the reset-form experience."
            : "Preview the form, or explore without signing in."}
        </p>
        <form
          className="stack"
          onSubmit={handleSubmit(submit)}
          noValidate
          autoComplete="off"
        >
          {mode === "register" && (
            <InputField
              id="auth-name"
              label="Full name"
              {...register("name")}
              error={errors.name?.message}
              autoComplete="off"
              placeholder="Your sample name"
            />
          )}
          <InputField
            id="auth-email"
            label="Email address"
            type="email"
            {...register("email")}
            error={errors.email?.message}
            autoComplete="off"
            placeholder="you@safeguard.example"
          />
          {mode !== "forgot" && (
            <InputField
              id="auth-password"
              label="Password"
              type="password"
              {...register("password")}
              error={errors.password?.message}
              hint={
                mode === "register"
                  ? "Use at least 12 characters for this sample form."
                  : "Use a fictional password for this preview."
              }
              autoComplete="off"
            />
          )}
          {mode === "register" && (
            <InputField
              id="auth-confirm"
              label="Confirm password"
              type="password"
              {...register("confirmPassword")}
              error={errors.confirmPassword?.message}
              autoComplete="off"
            />
          )}
          {mode === "login" && (
            <Link className="text-link small" href="/forgot-password">
              Forgot password?
            </Link>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Checking form…" : content.action}
          </Button>
          {message && <Notice live>{message}</Notice>}
          <Link className="button button-secondary" href="/dashboard">
            Explore preview without signing in
          </Link>
        </form>
        <p className="auth-switch">
          {mode === "login" ? (
            <>
              New here?{" "}
              <Link className="text-link" href="/register">
                Create an account
              </Link>
            </>
          ) : (
            <Link className="text-link" href="/login">
              Back to sign in
            </Link>
          )}
        </p>
      </div>
    </section>
  );
}
