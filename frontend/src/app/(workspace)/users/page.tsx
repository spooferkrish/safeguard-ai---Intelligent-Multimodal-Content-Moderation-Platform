import type { Metadata } from "next";
import { UserManagement } from "@/components/admin/users";
export const metadata: Metadata = { title: "User management" };
export default function UsersPage() {
  return <UserManagement />;
}
