import { LiveImageModeration } from "@/components/live/image-moderation";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage>
      <LiveImageModeration />
    </ProtectedPage>
  );
}
