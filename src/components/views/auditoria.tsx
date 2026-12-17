"use client";

import { useState } from "react";
import { RoleGate } from "@/components/app/restricted";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { AUDIT, USERS, userById } from "@/lib/demo/data";
import { formatDateTime } from "@/lib/format";

const ACTION_LABEL: Record<string, { label: string; tone: BadgeTone }> = {
  "lead.created": { label: "Lead criado", tone: "success" },
  "lead.updated": { label: "Lead editado", tone: "neutral" },
  "lead.stage_changed": { label: "Etapa alterada", tone: "info" },
  "lead.transferred": { label: "Transferência", tone: "brand" },
  "lead.deleted": { label: "Lead excluído", tone: "danger" },
  "user.created": { label: "Usuário criado", tone: "success" },
  "user.deactivated": { label: "Usuário desativado", tone: "danger" },
  "auth.login": { label: "Login", tone: "neutral" },
};

export function AuditView() {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const rows = AUDIT.filter((a) => (!actor || a.actorId === actor) && (!action || a.action === action)).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <RoleGate allow={["ADMIN"]}>
      <PageHeader title="Auditoria" description="Registro das ações realizadas no CRM: quem fez, o quê e quando. Os registros não podem ser editados." />
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-border p-4">
          <Select value={actor} onChange={(e) => setActor(e.target.value)} className="w-52" aria-label="Usuário">
            <option value="">Todos os usuários</option>
            {USERS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
          <Select value={action} onChange={(e) => setAction(e.target.value)} className="w-52" aria-label="Ação">
            <option value="">Todas as ações</option>
            {Object.entries(ACTION_LABEL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                <th className="px-5 py-3">Data e hora</th>
                <th className="px-4 py-3">Usuário</th>
                <th className="px-4 py-3">Ação</th>
                <th className="px-4 py-3">Registro</th>
                <th className="px-5 py-3">Detalhe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((a) => {
                const u = userById(a.actorId)!;
                const meta = ACTION_LABEL[a.action] ?? { label: a.action, tone: "neutral" as const };
                return (
                  <tr key={a.id} className="hover:bg-surface-muted/60">
                    <td className="num px-5 py-3 whitespace-nowrap text-muted">{formatDateTime(a.at)}</td>
                    <td className="px-4 py-3"><span className="flex items-center gap-2"><Avatar name={u.name} size={22} />{u.name}</span></td>
                    <td className="px-4 py-3"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                    <td className="px-4 py-3">{a.entity}</td>
                    <td className="px-5 py-3 text-muted">{a.detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </RoleGate>
  );
}
