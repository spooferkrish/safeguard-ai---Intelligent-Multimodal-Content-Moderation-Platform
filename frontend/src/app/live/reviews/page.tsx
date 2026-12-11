import { LiveReviewQueue } from "@/components/live/review-queue";
import { ProtectedPage } from "@/lib/auth-server";
export default function ReviewsPage() {
  return (
    <ProtectedPage roles={["moderator", "admin"]}>
      <LiveReviewQueue />
    </ProtectedPage>
  );
}
