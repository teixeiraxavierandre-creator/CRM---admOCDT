import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, ScrollText } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import type { DiffRow } from "@/lib/audit-format";
import { formatDateTime } from "@/lib/format";

export type AuditRow = {
  id: string; at: string; actorId: string | null; actorName: string; action: string; entityType: string; entityId: string | null;
  summary: string; ip: string | null; device: string; changes: DiffRow[];
};
type Filters = { quem: string; categoria: string; registro: string; de: string; ate: string; q: string };

export const ACTION_LABEL: Record<string, { label: string; tone: BadgeTone }> = {
  "lead.created": { label: "Lead criado", tone: "success" },
  "lead.updated": { label: "Lead editado", tone: "neutral" },
  "lead.note_added": { label: "Anotação", tone: "warning" },
  "lead.stage_changed": { label: "Etapa alterada", tone: "info" },
  "lead.transferred": { label: "Transferência", tone: "brand" },
  "lead.won": { label: "Venda concluída", tone: "success" },
  "lead.lost": { label: "Lead perdido", tone: "danger" },
  "lead.reopened": { label: "Lead reaberto", tone: "info" },
  "pipeline.updated": { label: "Funil alterado", tone: "brand" },
  "lead.deleted": { label: "Lead excluído", tone: "danger" },
  "activity.created": { label: "Atividade agendada", tone: "info" },
  "activity.completed": { label: "Atividade concluída", tone: "success" },
  "activity.reopened": { label: "Atividade reaberta", tone: "neutral" },
  "user.created": { label: "Usuário criado", tone: "success" },
  "user.updated": { label: "Usuário editado", tone: "neutral" },
  "user.role_changed": { label: "Perfil alterado", tone: "warning" },
  "user.deactivated": { label: "Usuário desativado", tone: "danger" },
  "user.reactivated": { label: "Usuário reativado", tone: "success" },
  "user.password_changed": { label: "Senha alterada", tone: "neutral" },
  "user.password_reset": { label: "Senha redefinida", tone: "warning" },
  "settings.list_item_added": { label: "Item de lista criado", tone: "success" },
  "settings.list_item_renamed": { label: "Item de lista renomeado", tone: "neutral" },
  "settings.list_item_enabled": { label: "Item de lista reativado", tone: "success" },
  "settings.list_item_disabled": { label: "Item de lista desativado", tone: "warning" },
  "auth.login": { label: "Login", tone: "neutral" },
  "auth.logout": { label: "Saída", tone: "neutral" },
  "auth.sessions_revoked": { label: "Sessões encerradas", tone: "warning" },
  "auth.login_failed": { label: "Login recusado", tone: "danger" },
  "auth.login_blocked": { label: "Login bloqueado", tone: "danger" },
  "security.access_denied": { label: "Acesso negado", tone: "danger" },
  "audit.exported": { label: "Auditoria exportada", tone: "warning" },
};

/**
 * Registro de auditoria (somente leitura; o banco impede edição e exclusão).
 * Filtros e páginas são feitos no servidor, pela URL — funcionam até sem JavaScript.
 */
export function AuditView({ rows, total, page, pageSize, filters, actors, categories, canExport }: {
  rows: AuditRow[]; total: number; page: number; pageSize: number; filters: Filters;
  actors: { id: string; name: string }[]; categories: [string, string][]; canExport: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const qs = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, ...extra })) if (v !== "" && !(k === "pagina" && String(v) === "1")) p.set(k, String(v));
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  const filtered = Object.values(filters).some(Boolean);
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);

  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Quem fez o quê, quando e de onde. Os registros não podem ser editados nem apagados — nem pelo administrador."
        actions={canExport && (
          <a href={`/auditoria/exportar${qs({})}`} className={buttonVariants({ variant: "secondary" })} download>
            <Download className="size-4" /> Exportar CSV
          </a>
        )}
      />
      <Card>
        <form method="get" className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]" aria-label="Filtros da auditoria">
          <label className="grid gap-1 text-xs font-semibold text-muted">Quem
            <Select name="quem" defaultValue={filters.quem}>
              <option value="">Todos</option>
              {actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted">Tipo de ação
            <Select name="categoria" defaultValue={filters.categoria}>
              <option value="">Todas</option>
              {categories.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted">De
            <Input type="date" name="de" defaultValue={filters.de} />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted">Até
            <Input type="date" name="ate" defaultValue={filters.ate} />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted">Buscar no detalhe
            <Input type="search" name="q" defaultValue={filters.q} maxLength={100} placeholder="Ex.: nome do lead" />
          </label>
          {filters.registro && <input type="hidden" name="registro" value={filters.registro} />}
          <div className="flex items-end gap-2">
            <button type="submit" className={buttonVariants({})}>Filtrar</button>
            {filtered && <Link href="/auditoria" className={buttonVariants({ variant: "ghost" })}>Limpar</Link>}
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-muted">
          <span className="num">{total ? `${from}–${to} de ${total}` : "0"} registro{total === 1 ? "" : "s"}</span>
          {filters.registro && <Badge tone="info">Histórico de um registro</Badge>}
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={ScrollText} title="Nenhum registro" description="Nenhuma ação corresponde aos filtros." />
        ) : (
          <ul className="divide-y divide-border border-t border-border" aria-label="Registros de auditoria">
            {rows.map((a) => {
              const meta = ACTION_LABEL[a.action] ?? { label: a.action, tone: "neutral" as const };
              return (
                <li key={a.id}>
                  <details className="group">
                    <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr] items-start gap-x-4 gap-y-1 px-5 py-3 hover:bg-surface-muted/60 md:grid-cols-[150px_190px_170px_1fr_auto] md:items-center">
                      <span className="num text-xs whitespace-nowrap text-muted">{formatDateTime(a.at)}</span>
                      <span className="flex min-w-0 items-center gap-2 text-sm"><Avatar name={a.actorName} size={22} /><span className="truncate">{a.actorName}</span></span>
                      <span><Badge tone={meta.tone}>{meta.label}</Badge></span>
                      <span className="col-span-2 min-w-0 text-sm text-muted md:col-span-1">{a.summary}</span>
                      <ChevronRight className="hidden size-4 text-subtle transition-transform group-open:rotate-90 md:block" aria-hidden />
                    </summary>
                    <div className="grid gap-4 bg-surface-muted/50 px-5 py-4 text-sm md:grid-cols-[1fr_260px]">
                      {a.changes.length > 0 ? (
                        <table className="w-full text-left text-sm" aria-label="Alterações">
                          <thead>
                            <tr className="text-xs text-muted"><th className="py-1 pr-4">Campo</th><th className="py-1 pr-4">Antes</th><th className="py-1">Depois</th></tr>
                          </thead>
                          <tbody>
                            {a.changes.map((c) => (
                              <tr key={c.field} className="align-top">
                                <td className="py-1 pr-4 font-semibold">{c.field}</td>
                                <td className="py-1 pr-4 text-danger line-through decoration-danger/40">{c.before ?? "—"}</td>
                                <td className="py-1 text-success">{c.after}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <p className="text-muted">Sem campos alterados para mostrar.</p>
                      )}
                      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                        <dt className="text-muted">Registro</dt><dd>{a.entityType}</dd>
                        <dt className="text-muted">IP</dt><dd className="num">{a.ip ?? "—"}</dd>
                        <dt className="text-muted">Navegador</dt><dd>{a.device}</dd>
                        {a.entityId && (
                          <>
                            <dt className="text-muted">Histórico</dt>
                            <dd className="flex flex-wrap gap-x-3">
                              <Link className="font-semibold text-brand-text hover:underline" href={`/auditoria?registro=${encodeURIComponent(a.entityId)}`}>Tudo deste registro</Link>
                              {a.entityType === "Lead" && <Link className="font-semibold text-brand-text hover:underline" href={`/leads/${a.entityId}`}>Abrir lead</Link>}
                            </dd>
                          </>
                        )}
                      </dl>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 && (
          <nav className="flex items-center justify-between border-t border-border px-4 py-3 text-sm" aria-label="Páginas">
            {page > 1 ? <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={`/auditoria${qs({ pagina: page - 1 })}`}><ChevronLeft className="size-4" /> Anteriores</Link> : <span />}
            <span className="num text-muted">Página {page} de {pages}</span>
            {page < pages ? <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={`/auditoria${qs({ pagina: page + 1 })}`}>Mais antigos <ChevronRight className="size-4" /></Link> : <span />}
          </nav>
        )}
      </Card>
    </>
  );
}
