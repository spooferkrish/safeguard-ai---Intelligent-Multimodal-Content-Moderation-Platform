import type { Metadata } from "next";
import { AccountSettings } from "@/components/settings/settings";
export const metadata: Metadata = { title: "Profile and account" };
export default function SettingsPage() {
  return <AccountSettings />;
}
