import type { Metadata } from "next";
import { StatusLookup } from "@/components/status-lookup";

export const metadata: Metadata = { title: "신청 확인 | 보인고 상담실" };

export default function StatusPage() {
  return <StatusLookup />;
}
