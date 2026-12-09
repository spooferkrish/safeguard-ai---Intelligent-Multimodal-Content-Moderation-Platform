import type { Metadata } from "next";
import { RewriteComparison } from "@/components/moderation/result";
export const metadata: Metadata = { title: "Rewrite comparison" };
export default async function RewritePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RewriteComparison id={id} />;
}
