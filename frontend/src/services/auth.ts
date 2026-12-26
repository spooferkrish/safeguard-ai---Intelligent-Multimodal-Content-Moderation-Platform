import { z } from "zod";
import { userSchema } from "@/lib/auth";
import { requestLive } from "@/services/live-moderation";
import { apiBaseUrl } from "@/lib/config";

export const providersSchema = z.object({ google_enabled: z.boolean() });
export const googleAuthorizationSchema = z.object({
  authorization_url: z.url().refine((value) => {
    const url = new URL(value);
    return url.origin === "https://accounts.google.com";
  }),
});
export function googleSignInUrl(next?: string) {
  const url = new URL(apiBaseUrl + "/auth/google/start");
  if (next) url.searchParams.set("next", next);
  return url.href;
}
export const linkGoogle = (currentPassword: string) =>
  requestLive("/auth/google/link", googleAuthorizationSchema, {
    body: { current_password: currentPassword },
  });
export const updateGoogleProfile = (username: string) =>
  requestLive("/auth/google/profile", googleAuthorizationSchema, {
    body: { username },
  });

export const googleMessages: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. You can try again.",
  google_flow_expired: "This Google sign-in request expired. Start again.",
  google_unavailable:
    "Google sign-in is temporarily unavailable. Try again shortly.",
  google_invalid_response:
    "Google identity could not be verified. Start sign-in again.",
  google_link_required:
    "Sign in with your existing password, then link Google from Your profile.",
  google_email_mismatch:
    "Choose the Google account with the same email as your SafeGuard account.",
  google_already_linked: "This account or Google identity is already linked.",
  google_account_conflict:
    "The account changed during sign-in. Try again or sign in with your password.",
  google_signin_failed:
    "Google sign-in could not complete. Contact your administrator if your account is disabled.",
};

export const signIn = (email: string, password: string, signal?: AbortSignal) =>
  requestLive("/auth/login", userSchema, { body: { email, password }, signal });
export const signUp = (
  username: string,
  email: string,
  password: string,
  signal?: AbortSignal,
) =>
  requestLive("/auth/register", userSchema, {
    body: { username, email, password },
    signal,
  });
export const signOut = () =>
  requestLive("/auth/logout", z.null(), { body: {} });
export const updateProfile = (
  username: string,
  email: string,
  currentPassword: string,
) =>
  requestLive("/auth/me", userSchema, {
    method: "PATCH",
    body: { username, email, current_password: currentPassword },
  });
