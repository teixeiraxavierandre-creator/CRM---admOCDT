import type { Metadata } from "next";
import { AuditView } from "@/components/views/auditoria";

export const metadata: Metadata = { title: "Auditoria" };

export default function Page() {
  return <AuditView />;
}
