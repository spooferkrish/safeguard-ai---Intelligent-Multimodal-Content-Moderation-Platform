import { LiveHistory } from "@/components/live/history";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage>
      <LiveHistory />
    </ProtectedPage>
  );
}
