import { AdminAnalytics } from "@/components/live/admin-analytics";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage roles={["admin"]}>
      <AdminAnalytics />
    </ProtectedPage>
  );
}
