import { LiveHistory } from "@/components/live/history";
import { ProtectedPage } from "@/lib/auth-server";
export default function ReviewsPage() {
  return (
    <ProtectedPage roles={["moderator", "admin"]}>
      <LiveHistory reviews />
    </ProtectedPage>
  );
}
