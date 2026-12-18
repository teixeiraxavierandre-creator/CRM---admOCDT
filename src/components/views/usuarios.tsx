"use client";

import { AlertCircle, KeyRound, Pencil, Power, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";
import { ROLE_LABEL } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/format";
import type { FormState } from "@/server/auth/actions";
import { resetPasswordAction, saveUserAction, setUserActiveAction } from "@/server/users/actions";
import { submitKeepingValues } from "@/lib/submit-keeping-values";

type Role = "ADMIN" | "GESTOR" | "VENDEDOR";
export type UserRow = {
  id: string; name: string; email: string; role: Role; jobTitle: string | null; active: boolean; managerId: string | null;
  lastLoginAt: Date | null; mustChangePassword: boolean; isTestData: boolean;
  manager: { name: string } | null;
  _count: { ownedLeads: number; reports: number };
};

type Dialog = { kind: "edit"; user?: UserRow } | { kind: "active"; user: UserRow } | { kind: "password"; user: UserRow } | null;

export function UsersView({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const toast = useToast();
  const managers = users.filter((u) => u.role === "GESTOR" && u.active);
  const done = (message?: string) => {
    setDialog(null);
    if (message) toast({ tone: "success", title: message });
  };

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Crie contas, defina cargo e perfil de acesso, redefina senhas e desative quem saiu da equipe."
        actions={<Button onClick={() => setDialog({ kind: "edit" })}><UserPlus /> Novo usuário</Button>}
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-sm">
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
            {users.map((u) => (
              <tr key={u.id} className={u.active ? "hover:bg-surface-muted/60" : "bg-surface-muted/40 text-muted"}>
                <td className="px-5 py-3">
                  <span className="flex items-center gap-3">
                    <Avatar name={u.name} size={32} />
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold text-foreground">
                        {u.name}
                        {u.id === currentUserId && <Badge tone="outline">Você</Badge>}
                        {u.isTestData && <Badge tone="warning">Teste</Badge>}
                      </span>
                      <span className="block text-xs text-muted">{u.email}</span>
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={u.role === "ADMIN" ? "brand" : u.role === "GESTOR" ? "info" : "neutral"}>{ROLE_LABEL[u.role]}</Badge>
                </td>
                <td className="px-4 py-3">{u.jobTitle ?? "—"}</td>
                <td className="px-4 py-3">{u.manager?.name ?? "—"}</td>
                <td className="px-4 py-3">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Nunca entrou"}</td>
                <td className="px-4 py-3">
                  {!u.active ? <Badge tone="neutral">Desativado</Badge> : u.mustChangePassword ? <Badge tone="warning">Senha provisória</Badge> : <Badge tone="success">Ativo</Badge>}
                </td>
                <td className="px-5 py-3">
                  <span className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "edit", user: u })} aria-label={`Editar ${u.name}`} title="Editar"><Pencil /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "password", user: u })} aria-label={`Redefinir senha de ${u.name}`} title="Redefinir senha"><KeyRound /></Button>
                    {u.id !== currentUserId && (
                      <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "active", user: u })} aria-label={u.active ? `Desativar ${u.name}` : `Reativar ${u.name}`} title={u.active ? "Desativar" : "Reativar"}>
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
        open={dialog?.kind === "edit"}
        onClose={() => setDialog(null)}
        title={dialog?.kind === "edit" && dialog.user ? "Editar usuário" : "Novo usuário"}
        description={dialog?.kind === "edit" && dialog.user ? undefined : "A pessoa entra com a senha provisória e define a própria senha no primeiro acesso."}
      >
        {dialog?.kind === "edit" && <UserForm key={dialog.user?.id ?? "new"} user={dialog.user} managers={managers} onDone={done} onCancel={() => setDialog(null)} />}
      </Modal>
      <Modal open={dialog?.kind === "active"} onClose={() => setDialog(null)} size="sm" title={dialog?.kind === "active" && dialog.user.active ? "Desativar conta" : "Reativar conta"}>
        {dialog?.kind === "active" && <ActiveForm key={dialog.user.id} user={dialog.user} onDone={done} onCancel={() => setDialog(null)} />}
      </Modal>
      <Modal open={dialog?.kind === "password"} onClose={() => setDialog(null)} size="sm" title="Redefinir senha">
        {dialog?.kind === "password" && <PasswordForm key={dialog.user.id} user={dialog.user} onDone={done} onCancel={() => setDialog(null)} />}
      </Modal>
    </>
  );
}

type FormProps = { onDone: (message?: string) => void; onCancel: () => void };

/** Executa a ação no servidor e fecha a janela quando dá certo. */
function useServerForm(fn: (s: FormState, fd: FormData) => Promise<FormState>, onDone: FormProps["onDone"]) {
  return useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await fn(prev, fd);
    if (result.ok) onDone(result.message);
    return result;
  }, {});
}

function FormError({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
    </p>
  );
}

function Footer({ onCancel, pending, label, variant = "primary" }: { onCancel: () => void; pending: boolean; label: string; variant?: "primary" | "danger" | "success" }) {
  return (
    <div className="-mx-6 mt-6 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
      <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
      <Button type="submit" variant={variant} disabled={pending}>{pending ? "Salvando…" : label}</Button>
    </div>
  );
}

function UserForm({ user, managers, onDone, onCancel }: FormProps & { user?: UserRow; managers: UserRow[] }) {
  const [state, action, pending] = useServerForm(saveUserAction, onDone);
  const v = state.values;
  const [role, setRole] = useState<Role>((v?.role as Role) || user?.role || "VENDEDOR");
  const fe = state.fieldErrors ?? {};
  const err = (k: string) => ({ "aria-invalid": !!fe[k] || undefined });

  return (
    <form onSubmit={submitKeepingValues(action)} noValidate>
      {user && <input type="hidden" name="id" value={user.id} />}
      <FormError state={state} />
      <div className="mt-1 grid gap-4 sm:grid-cols-2">
        <Field label="Nome completo" htmlFor="uf-name" required error={fe.name}>
          <Input id="uf-name" name="name" defaultValue={v?.name ?? user?.name} {...err("name")} />
        </Field>
        <Field label="E-mail (login)" htmlFor="uf-email" required error={fe.email}>
          <Input id="uf-email" name="email" type="email" defaultValue={v?.email ?? user?.email} {...err("email")} />
        </Field>
        <Field label="Cargo" htmlFor="uf-title" error={fe.jobTitle}>
          <Input id="uf-title" name="jobTitle" defaultValue={v?.jobTitle ?? user?.jobTitle ?? ""} placeholder="Ex.: Executivo de vendas" />
        </Field>
        <Field label="Perfil de acesso" htmlFor="uf-role" required error={fe.role} hint="Define o que a pessoa pode ver e fazer.">
          <Select id="uf-role" name="role" value={role} onChange={(e) => setRole(e.target.value as Role)} {...err("role")}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
        </Field>
        {role === "VENDEDOR" && (
          <Field label="Gestor responsável" htmlFor="uf-manager" required error={fe.managerId}>
            <Select id="uf-manager" name="managerId" defaultValue={v?.managerId ?? user?.managerId ?? managers[0]?.id} {...err("managerId")}>
              {!managers.length && <option value="">Cadastre um gestor primeiro</option>}
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
        )}
        {!user && (
          <Field label="Senha provisória" htmlFor="uf-pass" required error={fe.password} hint="Mínimo de 10 caracteres, com letras e números.">
            <Input id="uf-pass" name="password" type="password" autoComplete="new-password" {...err("password")} />
          </Field>
        )}
      </div>
      {user && user.role !== role && (
        <p className="mt-4 rounded-lg bg-warning-soft p-3 text-[13px] text-warning">Ao mudar o perfil, a pessoa é desconectada e precisa entrar de novo.</p>
      )}
      <Footer onCancel={onCancel} pending={pending} label={user ? "Salvar alterações" : "Criar usuário"} />
    </form>
  );
}

function ActiveForm({ user, onDone, onCancel }: FormProps & { user: UserRow }) {
  const [state, action, pending] = useServerForm(setUserActiveAction, onDone);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={user.id} />
      <input type="hidden" name="active" value={String(!user.active)} />
      <FormError state={state} />
      {user.active ? (
        <div className="mt-1 space-y-3 text-sm">
          <p><strong>{user.name}</strong> perde o acesso imediatamente: as sessões abertas são encerradas e o login fica bloqueado.</p>
          <p className="text-muted">O histórico, os leads e as atividades são mantidos.{user._count.ownedLeads > 0 && ` Esta pessoa tem ${user._count.ownedLeads} lead(s) em aberto: transfira-os para outro vendedor (Etapa 9).`}</p>
        </div>
      ) : (
        <p className="mt-1 text-sm"><strong>{user.name}</strong> volta a poder entrar no CRM com a senha atual.</p>
      )}
      <Footer onCancel={onCancel} pending={pending} label={user.active ? "Desativar conta" : "Reativar conta"} variant={user.active ? "danger" : "success"} />
    </form>
  );
}

function PasswordForm({ user, onDone, onCancel }: FormProps & { user: UserRow }) {
  const [state, action, pending] = useServerForm(resetPasswordAction, onDone);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate>
      <input type="hidden" name="id" value={user.id} />
      <FormError state={state} />
      <p className="mb-4 text-sm">Defina uma senha provisória para <strong>{user.name}</strong>. A pessoa é desconectada e escolhe uma senha nova no próximo acesso. Passe a senha provisória por um canal seguro.</p>
      <Field label="Senha provisória" htmlFor="rp-pass" required error={fe.password} hint="Mínimo de 10 caracteres, com letras e números.">
        <Input id="rp-pass" name="password" type="password" autoComplete="new-password" aria-invalid={!!fe.password || undefined} />
      </Field>
      <Footer onCancel={onCancel} pending={pending} label="Redefinir senha" />
    </form>
  );
}
