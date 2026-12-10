import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LiveShell } from "@/components/live/shell";
import { SessionProvider } from "@/components/auth/session";
import { getSession, AuthUnavailable } from "@/lib/auth-server";
export const metadata: Metadata = { title: "Live moderation" };
export default async function LiveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSession().catch(() => undefined);
  if (user === undefined) return <AuthUnavailable />;
  if (!user) redirect("/login");
  return (
    <SessionProvider key={`${user.id}-${user.role}`} user={user}>
      <LiveShell>{children}</LiveShell>
    </SessionProvider>
  );
}
