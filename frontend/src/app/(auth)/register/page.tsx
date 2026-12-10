import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getSession } from "@/lib/auth-server";
import { roleHome } from "@/lib/auth";
export const metadata: Metadata = { title: "Create account" };
export default async function RegistrationPage() {
  const user = await getSession().catch(() => null);
  if (user) redirect(roleHome(user.role));
  return <AuthForm mode="register" />;
}
