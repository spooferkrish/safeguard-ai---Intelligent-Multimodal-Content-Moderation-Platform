import type { Metadata } from "next";
import { SubmissionHistory } from "@/components/history/history";
export const metadata: Metadata = { title: "Submission history" };
export default function HistoryPage() {
  return <SubmissionHistory />;
}
