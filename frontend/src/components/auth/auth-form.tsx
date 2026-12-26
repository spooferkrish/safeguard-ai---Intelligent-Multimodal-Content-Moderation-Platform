"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Nfc,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { loginSchema, registrationSchema, safeReturnPath } from "@/lib/auth";
import { googleMessages, signIn, signUp } from "@/services/auth";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { LiveApiError } from "@/services/live-moderation";
type Values = { username?: string; email: string; password: string };
function LoginFields({
  submit,
  busy,
}: {
  submit: (values: Values) => Promise<void>;
  busy: boolean;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <InputField
        id="auth-email"
        label="Email address"
        type="email"
        autoComplete="username"
        {...register("email")}
        error={errors.email?.message}
      />
      <div className="login-password">
        <InputField
          id="auth-password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          {...register("password")}
          error={errors.password?.message}
        />
        <button
          type="button"
          className="password-visibility"
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-controls="auth-password"
          onClick={() => setShowPassword(!showPassword)}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <Link className="text-link small recovery-link" href="/forgot-password">
        Forgot password?
      </Link>
      <Button
        type="submit"
        className="login-submit"
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? "Signing in..." : "Sign in"}
        {busy ? (
          <LoaderCircle
            className="login-spinner"
            size={18}
            aria-hidden="true"
          />
        ) : (
          <ArrowRight size={18} aria-hidden="true" />
        )}
      </Button>
    </form>
  );
}
function RegistrationFields({
  submit,
  busy,
}: {
  submit: (values: Values) => Promise<void>;
  busy: boolean;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof registrationSchema>>({
    resolver: zodResolver(registrationSchema),
  });
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <InputField
        id="auth-username"
        label="Username"
        autoComplete="username"
        hint="2-80 ASCII characters without spaces."
        {...register("username")}
        error={errors.username?.message}
      />
      <InputField
        id="auth-email"
        label="Email address"
        type="email"
        autoComplete="email"
        {...register("email")}
        error={errors.email?.message}
      />
      <InputField
        id="auth-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="Use a passphrase of 15-128 characters."
        {...register("password")}
        error={errors.password?.message}
      />
      <InputField
        id="auth-confirm"
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        {...register("confirmPassword")}
        error={errors.confirmPassword?.message}
      />
      <Button type="submit" disabled={busy}>
        {busy ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
export function AuthForm({
  mode,
  next,
  updated = false,
  googleError,
}: {
  mode: "login" | "register" | "forgot";
  next?: string;
  updated?: boolean;
  googleError?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const working = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  async function submit(values: Values) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    const current = new AbortController();
    controller.current = current;
    try {
      const user =
        mode === "register"
          ? await signUp(
              values.username ?? "",
              values.email,
              values.password,
              current.signal,
            )
          : await signIn(values.email, values.password, current.signal);
      if (!current.signal.aborted) {
        router.replace(safeReturnPath(next, user.role));
        router.refresh();
      }
    } catch (failure) {
      if (!current.signal.aborted)
        setError(
          failure instanceof LiveApiError
            ? failure.message
            : "Could not complete sign-in. Try again.",
        );
    } finally {
      working.current = false;
      if (!current.signal.aborted) setBusy(false);
    }
  }
  return (
    <section
      className={mode === "login" ? "auth-page login-page" : "auth-page"}
    >
      {mode === "login" ? (
        <div className="login-scene">
          <div className="access-pass" aria-hidden="true">
            <ShieldCheck className="pass-seal" />
            <Nfc className="pass-signal" />
            <span>SafeGuard AI</span>
          </div>
          <div className="login-caption">
            <h1>Your private workspace.</h1>
            <p>Sign in to review submissions and their moderation history.</p>
          </div>
        </div>
      ) : (
        <div className="auth-intro">
          <h1>
            {mode === "register"
              ? "Make room for better decisions."
              : "A way back to your workspace."}
          </h1>
          <p>Keep content, context, and the next decision together.</p>
          <Notice>
            {mode === "forgot"
              ? "Email recovery is not available yet. Contact your administrator for a password reset."
              : "Your account opens a private workspace for content and its moderation history."}
          </Notice>
        </div>
      )}
      <div className="auth-card glass">
        {mode === "login" && (
          <div className="login-emblem" aria-hidden="true">
            <KeyRound size={22} strokeWidth={1.6} />
          </div>
        )}
        <h2>
          {mode === "register"
            ? "Create an account"
            : mode === "forgot"
              ? "Account recovery"
              : "Sign in"}
        </h2>
        <p>
          {mode === "register"
            ? "Start with a personal account. An administrator can assign staff access."
            : mode === "login"
              ? "Enter your account details to continue."
              : "Use your SafeGuard AI account."}
        </p>
        {updated && mode === "login" && (
          <Notice>
            Your profile was updated. Sign in with your current email.
          </Notice>
        )}
        {googleError && (
          <Notice error>
            {googleMessages[googleError] ??
              "Google sign-in could not complete. Try again."}
          </Notice>
        )}
        {mode !== "forgot" && <GoogleSignIn next={next} busy={busy} />}
        {mode === "register" ? (
          <RegistrationFields submit={submit} busy={busy} />
        ) : mode === "login" ? (
          <LoginFields submit={submit} busy={busy} />
        ) : (
          <Link className="button button-secondary" href="/login">
            Back to sign in
          </Link>
        )}
        {error && <Notice error>{error}</Notice>}
        <p className="auth-switch">
          {mode === "login" ? (
            <Link className="text-link" href="/register">
              Create an account
            </Link>
          ) : mode === "register" ? (
            <Link className="text-link" href="/login">
              Already registered? Sign in
            </Link>
          ) : null}
        </p>
      </div>
    </section>
  );
}
