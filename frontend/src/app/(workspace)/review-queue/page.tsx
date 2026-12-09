import type { Metadata } from "next";
import { ReviewQueue } from "@/components/review/review-queue";
export const metadata: Metadata = { title: "Human review queue" };
export default function ReviewQueuePage() {
  return <ReviewQueue />;
}
