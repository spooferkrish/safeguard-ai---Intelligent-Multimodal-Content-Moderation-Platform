import { AdminPolicies } from "@/components/live/admin-policies";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage roles={["admin"]}>
      <AdminPolicies />
    </ProtectedPage>
  );
}
