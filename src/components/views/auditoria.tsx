"use client";

import { ScrollText } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/format";

export type AuditRow = { id: string; at: string; actorId: string | null; actorName: string; action: string; entityType: string; summary: string; ip: string | null };

const ACTION_LABEL: Record<string, { label: string; tone: BadgeTone }> = {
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
  "auth.login_failed": { label: "Login recusado", tone: "danger" },
  "auth.login_blocked": { label: "Login bloqueado", tone: "danger" },
};

/** Registro de auditoria (somente leitura; o banco impede edição e exclusão). */
export function AuditView({ rows }: { rows: AuditRow[] }) {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const actors = useMemo(() => [...new Map(rows.filter((r) => r.actorId).map((r) => [r.actorId!, r.actorName])).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")), [rows]);
  const actions = useMemo(() => [...new Set(rows.map((r) => r.action))].sort(), [rows]);
  const shown = rows.filter((a) => (!actor || a.actorId === actor) && (!action || a.action === action));

  return (
    <>
      <PageHeader title="Auditoria" description="Registro das ações realizadas no CRM: quem fez, o quê e quando. Os registros não podem ser editados nem apagados." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <Select value={actor} onChange={(e) => setActor(e.target.value)} className="w-52" aria-label="Usuário">
            <option value="">Todos os usuários</option>
            {actors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </Select>
          <Select value={action} onChange={(e) => setAction(e.target.value)} className="w-60" aria-label="Ação">
            <option value="">Todas as ações</option>
            {actions.map((k) => <option key={k} value={k}>{ACTION_LABEL[k]?.label ?? k}</option>)}
          </Select>
          <span className="num ml-auto text-sm text-muted">{shown.length} registro{shown.length === 1 ? "" : "s"}{rows.length >= 500 ? " (últimos 500)" : ""}</span>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon={ScrollText} title="Nenhum registro" description="Nenhuma ação corresponde aos filtros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Data e hora</th>
                  <th className="px-4 py-3">Usuário</th>
                  <th className="px-4 py-3">Ação</th>
                  <th className="px-4 py-3">Registro</th>
                  <th className="px-4 py-3">Detalhe</th>
                  <th className="px-5 py-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((a) => {
                  const meta = ACTION_LABEL[a.action] ?? { label: a.action, tone: "neutral" as const };
                  return (
                    <tr key={a.id} className="hover:bg-surface-muted/60">
                      <td className="num px-5 py-3 whitespace-nowrap text-muted">{formatDateTime(a.at)}</td>
                      <td className="px-4 py-3"><span className="flex items-center gap-2"><Avatar name={a.actorName} size={22} />{a.actorName}</span></td>
                      <td className="px-4 py-3"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                      <td className="px-4 py-3">{a.entityType}</td>
                      <td className="px-4 py-3 text-muted">{a.summary}</td>
                      <td className="num px-5 py-3 text-xs text-subtle">{a.ip ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
