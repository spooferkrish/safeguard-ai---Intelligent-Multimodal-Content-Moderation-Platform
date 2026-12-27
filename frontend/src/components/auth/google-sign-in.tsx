"use client";

import Image from "next/image";
import { useLiveQuery } from "@/hooks/use-live-query";
import { googleSignInUrl, providersSchema } from "@/services/auth";

export function GoogleSignIn({ next, busy }: { next?: string; busy: boolean }) {
  const { data, error } = useLiveQuery("/auth/providers", providersSchema);
  if (error)
    return (
      <p className="small muted">Google sign-in is temporarily unavailable.</p>
    );
  if (!data?.google_enabled) return null;
  return (
    <div className="google-sign-in">
      <a
        className="google-button"
        href={busy ? undefined : googleSignInUrl(next)}
        aria-disabled={busy}
      >
        <Image src="/google-g.png" width={20} height={20} alt="" />
        <span>Continue with Google</span>
      </a>
      <div className="auth-divider">
        <span>or use your email</span>
      </div>
    </div>
  );
}
