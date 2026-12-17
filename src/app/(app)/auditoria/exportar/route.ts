import type { NextRequest } from "next/server";
import { audit } from "@/server/audit";
import { csvCell, diffRows } from "@/lib/audit-format";
import { getCurrentSession } from "@/server/auth/current";
import { exportAuditLogs, type AuditFilters } from "@/server/data/access";
import { db } from "@/server/db";
import { can } from "@/server/permissions/policy";
import { getRequestInfo } from "@/server/request";
import { recordDenied } from "@/server/security";

/** Exporta a auditoria filtrada em CSV (Excel em português: separador ";"). Somente Admin; a exportação também é auditada. */
export async function GET(request: NextRequest) {
  const user = await getCurrentSession();
  const req = await getRequestInfo();
  if (!user || user.mustChangePassword) return new Response("Não autorizado.", { status: 401 });
  if (!can(user, "audit.export")) {
    await recordDenied(db, user, { area: "exportação da auditoria" }, req);
    return new Response("Acesso negado.", { status: 403 });
  }
  const sp = request.nextUrl.searchParams;
  const filters: AuditFilters = { actorId: sp.get("quem"), category: sp.get("categoria"), entityId: sp.get("registro"), from: sp.get("de"), to: sp.get("ate"), q: sp.get("q") };
  const rows = await exportAuditLogs(db, user, filters);

  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "medium" });
  const header = ["Data e hora", "Usuário", "E-mail", "Ação", "Registro", "ID do registro", "Detalhe", "Alterações", "IP", "Navegador"];
  const lines = rows.map((r) =>
    [
      fmt.format(r.createdAt), r.actor?.name ?? "Sistema / não identificado", r.actor?.email ?? "", r.action, r.entityType, r.entityId ?? "", r.summary,
      diffRows(r.diff).map((c) => `${c.field}: ${c.before === null ? "" : `${c.before} → `}${c.after}`).join(" | "),
      r.ip ?? "", r.userAgent ?? "",
    ].map(csvCell).join(";"),
  );
  const used = Object.entries(filters).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(", ");
  await audit(db, {
    actorId: user.id, action: "audit.exported", entityType: "Auditoria",
    summary: `Exportou ${rows.length} registro(s) da auditoria${used ? ` (filtros: ${used})` : ""}`, ip: req.ip, userAgent: req.userAgent,
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response("\uFEFF" + [header.join(";"), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="auditoria-ocdt-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
