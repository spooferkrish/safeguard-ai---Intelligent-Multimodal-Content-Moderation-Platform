import { z } from "zod";
import { userSchema } from "@/lib/auth";
import { requestLive } from "@/services/live-moderation";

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
