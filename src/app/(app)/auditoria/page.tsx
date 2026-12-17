import type { Metadata } from "next";
import { Suspense } from "react";
import { Restricted } from "@/components/app/server-guard";
import { AuditView } from "@/components/views/auditoria";
import { requireUser } from "@/server/auth/current";
import { listAuditLogs } from "@/server/data/access";
import { db } from "@/server/db";
import { can } from "@/server/permissions/policy";

export const metadata: Metadata = { title: "Auditoria" };

async function Content() {
  const user = await requireUser();
  if (!can(user, "audit.view")) return <Restricted />;
  const logs = await listAuditLogs(db, user);
  const rows = logs.map((a) => ({
    id: a.id,
    at: a.createdAt.toISOString(),
    actorId: a.actorId,
    actorName: a.actor?.name ?? "Sistema / não identificado",
    action: a.action,
    entityType: a.entityType,
    summary: a.summary,
    ip: a.ip,
  }));
  return <AuditView rows={rows} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <Content />
    </Suspense>
  );
}
