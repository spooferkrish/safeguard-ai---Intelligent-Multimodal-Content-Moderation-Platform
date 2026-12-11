import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { cache } from "react";

import { userSchema, type Role, type User } from "@/lib/auth";
import { resolveInternalApiBaseUrl } from "@/lib/config";

export const getSession = cache(async (): Promise<User | null> => {
  const session = (await cookies()).get("safeguard_session");
  if (!session) return null;
  const internalApiBaseUrl = resolveInternalApiBaseUrl(
    process.env.INTERNAL_API_BASE_URL,
  );
  const response = await fetch(internalApiBaseUrl + "/auth/me", {
    headers: { Cookie: `safeguard_session=${session.value}` },
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Authentication service unavailable");
  return userSchema.parse(await response.json());
});

export function AuthUnavailable() {
  return (
    <section className="glass panel stack">
      <h1>Sign-in service unavailable</h1>
      <p>Check the backend connection, then reload this page.</p>
      <Link className="text-link" href="/status">
        Check service status
      </Link>
    </section>
  );
}

export async function ProtectedPage({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: Role[];
}) {
  let user: User | null;
  try {
    user = await getSession();
  } catch {
    return <AuthUnavailable />;
  }
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/unauthorized");
  return <>{children}</>;
}
