import type { Metadata } from "next";
import { ModerationResult } from "@/components/moderation/result";
export const metadata: Metadata = { title: "Moderation result" };
export default async function ResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ModerationResult id={id} />;
}
