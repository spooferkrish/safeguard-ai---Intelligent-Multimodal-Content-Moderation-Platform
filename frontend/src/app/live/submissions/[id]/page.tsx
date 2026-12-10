import { ProtectedPage } from "@/lib/auth-server";
import { notFound } from "next/navigation";
import { LiveSubmission } from "@/components/live/submission";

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
      <LiveSubmission id={recordId} />
    </ProtectedPage>
  );
}
