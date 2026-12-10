import { notFound } from "next/navigation";
import { LiveReview } from "@/components/live/review";
import { ProtectedPage } from "@/lib/auth-server";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) notFound();
  return (
    <ProtectedPage roles={["moderator", "admin"]}>
      <LiveReview id={Number(id)} />
    </ProtectedPage>
  );
}
