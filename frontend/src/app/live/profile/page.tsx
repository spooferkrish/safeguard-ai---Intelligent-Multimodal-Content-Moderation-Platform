import { LiveProfile } from "@/components/live/profile";
import { ProtectedPage } from "@/lib/auth-server";
export default function ProfilePage() {
  return (
    <ProtectedPage>
      <LiveProfile />
    </ProtectedPage>
  );
}
