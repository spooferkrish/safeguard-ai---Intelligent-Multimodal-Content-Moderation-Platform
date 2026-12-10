import { LiveHistory } from "@/components/live/history";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage roles={["admin"]}>
      <LiveHistory all />
    </ProtectedPage>
  );
}
