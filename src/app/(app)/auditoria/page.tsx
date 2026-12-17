import type { Metadata } from "next";
import { Suspense } from "react";
import { Denied } from "@/components/app/server-guard";
import { AuditView, type AuditRow } from "@/components/views/auditoria";
import { diffIds, diffRows, shortUserAgent } from "@/lib/audit-format";
import { requireUser } from "@/server/auth/current";
import { AUDIT_CATEGORIES, listAuditActors, resolveAuditNames, searchAuditLogs, type AuditFilters } from "@/server/data/access";
import { db } from "@/server/db";
import { can } from "@/server/permissions/policy";

export const metadata: Metadata = { title: "Auditoria" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Content({ searchParams }: { searchParams: PageProps<"/auditoria">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user, "audit.view")) return <Denied area="Auditoria" />;
  const sp = await searchParams;
  const filters: AuditFilters = { actorId: one(sp.quem), category: one(sp.categoria), entityId: one(sp.registro), from: one(sp.de), to: one(sp.ate), q: one(sp.q) };
  const page = Number.parseInt(one(sp.pagina) || "1", 10);
  const [result, actors] = await Promise.all([searchAuditLogs(db, user, filters, page), listAuditActors(db, user)]);
  const names = await resolveAuditNames(db, user, result.rows.flatMap((r) => diffIds(r.diff)));
  const rows: AuditRow[] = result.rows.map((a) => ({
    id: a.id,
    at: a.createdAt.toISOString(),
    actorId: a.actorId,
    actorName: a.actor?.name ?? "Sistema / não identificado",
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    summary: a.summary,
    ip: a.ip,
    device: shortUserAgent(a.userAgent),
    changes: diffRows(a.diff, names),
  }));
  return (
    <AuditView
      rows={rows}
      total={result.total}
      page={result.page}
      pageSize={result.pageSize}
      filters={{ quem: one(sp.quem), categoria: one(sp.categoria), registro: one(sp.registro), de: one(sp.de), ate: one(sp.ate), q: one(sp.q) }}
      actors={actors}
      categories={Object.entries(AUDIT_CATEGORIES)}
      canExport={can(user, "audit.export")}
    />
  );
}

export default function Page({ searchParams }: PageProps<"/auditoria">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
