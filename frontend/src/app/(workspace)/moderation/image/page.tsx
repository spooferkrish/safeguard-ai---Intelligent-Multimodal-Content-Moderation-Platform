import type { Metadata } from "next";
import { ImageModeration } from "@/components/moderation/image-moderation";
export const metadata: Metadata = { title: "Image moderation" };
export default function ImageModerationPage() {
  return <ImageModeration />;
}
