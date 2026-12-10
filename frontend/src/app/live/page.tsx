import { redirect } from "next/navigation";
import { getSession, AuthUnavailable } from "@/lib/auth-server";
import { roleHome } from "@/lib/auth";
export default async function LiveHome() {
  const user = await getSession().catch(() => undefined);
  if (user === undefined) return <AuthUnavailable />;
  redirect(user ? roleHome(user.role) : "/login");
}
