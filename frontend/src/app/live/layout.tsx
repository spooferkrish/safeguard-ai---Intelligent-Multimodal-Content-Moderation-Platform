import type { Metadata } from "next";
import { LiveShell } from "@/components/live/shell";

export const metadata: Metadata = { title: "Live moderation" };

export default function LiveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <LiveShell>{children}</LiveShell>;
}
