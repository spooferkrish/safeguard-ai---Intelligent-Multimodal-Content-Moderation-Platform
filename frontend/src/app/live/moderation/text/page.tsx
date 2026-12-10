import { LiveTextModeration } from "@/components/live/text-moderation";
import { ProtectedPage } from "@/lib/auth-server";
export default function LiveTextPage() {
  return (
    <ProtectedPage>
      <LiveTextModeration />
    </ProtectedPage>
  );
}
