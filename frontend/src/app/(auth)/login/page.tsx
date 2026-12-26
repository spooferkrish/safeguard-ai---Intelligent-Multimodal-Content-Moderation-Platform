import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getSession } from "@/lib/auth-server";
import { roleHome } from "@/lib/auth";
export const metadata: Metadata = { title: "Sign in" };
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    updated?: string;
    google_error?: string;
  }>;
}) {
  const user = await getSession().catch(() => null);
  if (user) redirect(roleHome(user.role));
  const { next, updated, google_error } = await searchParams;
  return (
    <AuthForm
      mode="login"
      next={typeof next === "string" ? next : undefined}
      updated={updated === "1"}
      googleError={typeof google_error === "string" ? google_error : undefined}
    />
  );
}
