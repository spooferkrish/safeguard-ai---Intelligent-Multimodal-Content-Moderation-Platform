import type { Metadata } from "next";
import { PolicySettings } from "@/components/admin/policies";
export const metadata: Metadata = { title: "Moderation policies" };
export default function PoliciesPage() {
  return <PolicySettings />;
}
