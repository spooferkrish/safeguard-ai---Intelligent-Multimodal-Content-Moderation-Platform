import { ProtectedPage } from "@/lib/auth-server";
import { notFound } from "next/navigation";
import { LiveComparison } from "@/components/live/comparison";

export default async function LiveSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recordId = Number(id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(recordId)) notFound();
  return (
    <ProtectedPage>
      <LiveComparison id={recordId} />
    </ProtectedPage>
  );
}
