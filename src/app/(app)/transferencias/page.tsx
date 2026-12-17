import type { Metadata } from "next";
import { Suspense } from "react";
import { Denied } from "@/components/app/server-guard";
import { TransfersView } from "@/components/views/transferencias";
import { requireUser } from "@/server/auth/current";
import { listTransfers } from "@/server/data/access";
import { db } from "@/server/db";
import { can } from "@/server/permissions/policy";

export const metadata: Metadata = { title: "Transferências" };

async function Content() {
  const user = await requireUser();
  if (!can(user, "transfer.view")) return <Denied area="Transferências" />;
  const list = await listTransfers(db, user);
  const rows = list.map((t) => ({
    id: t.id,
    at: t.createdAt.toISOString(),
    leadId: t.lead.id,
    leadName: t.lead.company || t.lead.fullName,
    leadDeleted: !!t.lead.deletedAt,
    from: t.fromUser.name,
    to: t.toUser.name,
    by: t.byUser.name,
    reason: t.reason,
    activitiesReassigned: t.activitiesReassigned,
    fromStage: t.fromStage?.name ?? null,
    toStage: t.toStage?.name ?? null,
  }));
  return <TransfersView rows={rows} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <Content />
    </Suspense>
  );
}
