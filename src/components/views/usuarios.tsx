"use client";

import { Pencil, Power, UserPlus } from "lucide-react";
import { useState } from "react";
import { RoleGate } from "@/components/app/restricted";
import { ROLE_LABEL } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { useComingSoon } from "@/components/ui/toast";
import { DEMO_TODAY, USERS, userById, type DemoUser, type Role } from "@/lib/demo/data";
import { formatRelative } from "@/lib/format";

export function UsersView() {
  const soon = useComingSoon();
  const [editing, setEditing] = useState<DemoUser | "new" | null>(null);
  const managers = USERS.filter((u) => u.role === "GESTOR");

  return (
    <RoleGate allow={["ADMIN"]}>
      <PageHeader
        title="Usuários"
        description="Crie contas, defina cargo e perfil de acesso, e desative quem saiu da equipe."
        actions={<Button onClick={() => setEditing("new")}><UserPlus /> Novo usuário</Button>}
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold text-muted">
              <th className="px-5 py-3">Usuário</th>
              <th className="px-4 py-3">Perfil</th>
              <th className="px-4 py-3">Cargo</th>
              <th className="px-4 py-3">Gestor</th>
              <th className="px-4 py-3">Último acesso</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {USERS.map((u) => (
              <tr key={u.id} className={u.active ? "hover:bg-surface-muted/60" : "bg-surface-muted/40 text-muted"}>
                <td className="px-5 py-3">
                  <span className="flex items-center gap-3">
                    <Avatar name={u.name} size={32} />
                    <span>
                      <span className="block font-semibold text-foreground">{u.name}</span>
                      <span className="block text-xs text-muted">{u.email}</span>
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={u.role === "ADMIN" ? "brand" : u.role === "GESTOR" ? "info" : "neutral"}>{ROLE_LABEL[u.role]}</Badge>
                </td>
                <td className="px-4 py-3">{u.jobTitle}</td>
                <td className="px-4 py-3">{u.managerId ? userById(u.managerId)!.name : "—"}</td>
                <td className="px-4 py-3">{formatRelative(u.lastLoginAt, DEMO_TODAY)}</td>
                <td className="px-4 py-3">{u.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Desativado</Badge>}</td>
                <td className="px-5 py-3">
                  <span className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(u)} aria-label={`Editar ${u.name}`}><Pencil /></Button>
                    {u.role !== "ADMIN" && (
                      <Button variant="ghost" size="sm" onClick={() => soon("Etapa 5", u.active ? "A desativação de contas" : "A reativação de contas")} aria-label={u.active ? `Desativar ${u.name}` : `Reativar ${u.name}`}>
                        <Power className={u.active ? "text-danger" : "text-success"} />
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Novo usuário" : "Editar usuário"}
        description="A senha inicial será definida pelo administrador e trocada no primeiro acesso."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={() => { setEditing(null); soon("Etapa 5", "O cadastro de usuários"); }}>Salvar</Button>
          </>
        }
      >
        {editing !== null && <UserForm user={editing === "new" ? undefined : editing} managers={managers} />}
      </Modal>
    </RoleGate>
  );
}

function UserForm({ user, managers }: { user?: DemoUser; managers: DemoUser[] }) {
  const [role, setRole] = useState<Role>(user?.role ?? "VENDEDOR");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome completo" htmlFor="uf-name" required>
        <Input id="uf-name" defaultValue={user?.name} />
      </Field>
      <Field label="E-mail (login)" htmlFor="uf-email" required>
        <Input id="uf-email" type="email" defaultValue={user?.email} />
      </Field>
      <Field label="Cargo" htmlFor="uf-title">
        <Input id="uf-title" defaultValue={user?.jobTitle} placeholder="Ex.: Executivo de vendas" />
      </Field>
      <Field label="Perfil de acesso" htmlFor="uf-role" required hint="Define o que a pessoa pode ver e fazer.">
        <Select id="uf-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </Field>
      {role === "VENDEDOR" && (
        <Field label="Gestor responsável" htmlFor="uf-manager" required>
          <Select id="uf-manager" defaultValue={user?.managerId ?? managers[0]?.id}>
            {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
        </Field>
      )}
      {!user && (
        <Field label="Senha inicial" htmlFor="uf-pass" required hint="Mínimo de 10 caracteres.">
          <Input id="uf-pass" type="password" autoComplete="new-password" />
        </Field>
      )}
    </div>
  );
}
