import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";

export const metadata: Metadata = { title: "선생님 | 보인고 상담실" };

export default function AdminPage() {
  return <AdminApp />;
}
