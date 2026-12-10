"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import { type User, userSchema } from "@/lib/auth";
import { requestLive } from "@/services/live-moderation";

type Identity = { user: User; endSession: (destination?: string) => void };
const IdentityContext = createContext<Identity | null>(null);

export function SessionProvider({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [ended, setEnded] = useState(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const endSession = useCallback(
    (destination = "/login") => {
      setEnded(true);
      channelRef.current?.postMessage("signed-out");
      router.replace(destination);
      router.refresh();
    },
    [router],
  );
  useEffect(() => {
    const expired = () => {
      setEnded(true);
      router.replace("/login");
      router.refresh();
    };
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("safeguard-auth");
        channel.onmessage = expired;
        channelRef.current = channel;
      }
    } catch {
      /* Server revocation remains authoritative if browser messaging is blocked. */
    }
    const check = () => {
      void requestLive("/auth/me", userSchema)
        .then((current) => {
          if (current.id !== user.id || current.role !== user.role)
            router.refresh();
        })
        .catch(() => {
          /* A 401 is handled by the shared authenticated client. */
        });
    };
    window.addEventListener("auth:expired", expired);
    window.addEventListener("focus", check);
    return () => {
      window.removeEventListener("auth:expired", expired);
      window.removeEventListener("focus", check);
      channelRef.current = null;
      channel?.close();
    };
  }, [router, user.id, user.role]);
  return (
    <IdentityContext.Provider value={{ user, endSession }}>
      {ended ? (
        <p className="notice" role="status">
          Returning to sign in…
        </p>
      ) : (
        children
      )}
    </IdentityContext.Provider>
  );
}

export function useIdentity() {
  const identity = useContext(IdentityContext);
  if (!identity)
    throw new Error("Live screens require an authenticated session");
  return identity;
}
