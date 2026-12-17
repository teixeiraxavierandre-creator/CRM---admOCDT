import type { Metadata } from "next";
import { RequirePermission } from "@/components/app/server-guard";
import { AuditView } from "@/components/views/auditoria";

export const metadata: Metadata = { title: "Auditoria" };

export default function Page() {
  return (
    <RequirePermission permission="audit.view">
      <AuditView />
    </RequirePermission>
  );
}
