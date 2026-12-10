import { AdminUsers } from "@/components/live/admin-users";
import { ProtectedPage } from "@/lib/auth-server";
export default function Page() {
  return (
    <ProtectedPage roles={["admin"]}>
      <AdminUsers />
    </ProtectedPage>
  );
}
