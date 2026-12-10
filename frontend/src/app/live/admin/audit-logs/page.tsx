import { AdminAudits } from "@/components/live/admin-audits";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage roles={["admin"]}>
      <AdminAudits />
    </ProtectedPage>
  );
}
