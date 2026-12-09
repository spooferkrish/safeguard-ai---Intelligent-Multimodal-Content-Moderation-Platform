import type { Metadata } from "next";
import { TextModeration } from "@/components/moderation/text-moderation";
export const metadata: Metadata = { title: "Text moderation" };
export default function TextModerationPage() {
  return <TextModeration />;
}
