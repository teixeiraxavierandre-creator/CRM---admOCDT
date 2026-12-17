"use client";

import { CheckCircle2, Laptop, LogOut } from "lucide-react";
import { useActionState } from "react";
import { ROLE_LABEL } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/format";
import { logoutAction, logoutOtherSessionsAction, type FormState } from "@/server/auth/actions";
import type { SessionUser } from "@/server/auth/session-user";
import { ChangePasswordForm } from "./change-password-form";

type SessionRow = { id: string; createdAt: Date; lastSeenAt: Date; ip: string | null; userAgent: string | null };

function device(ua: string | null) {
  if (!ua) return "Navegador desconhecido";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

export function AccountView({ user, sessions, currentSessionId }: { user: SessionUser; sessions: SessionRow[]; currentSessionId: string }) {
  const [state, closeOthers, pending] = useActionState<FormState, FormData>(logoutOtherSessionsAction, {});
  const others = sessions.filter((s) => s.id !== currentSessionId).length;

  return (
    <>
      <PageHeader title="Minha conta" description="Seus dados de acesso, senha e sessões abertas." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size={52} />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs font-semibold text-muted">Perfil de acesso</dt><dd className="mt-1"><Badge tone={user.role === "ADMIN" ? "brand" : user.role === "GESTOR" ? "info" : "neutral"}>{ROLE_LABEL[user.role]}</Badge></dd></div>
            <div><dt className="text-xs font-semibold text-muted">Cargo</dt><dd className="mt-1 font-medium">{user.jobTitle ?? "—"}</dd></div>
          </dl>
          <p className="mt-6 text-xs text-muted">Nome, e-mail, cargo e perfil são alterados pelo administrador.</p>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-base font-bold">Alterar senha</h2>
          <ChangePasswordForm />
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Sessões abertas</h2>
              <p className="text-sm text-muted">Navegadores conectados à sua conta. Encerrar uma sessão exige novo login naquele aparelho.</p>
            </div>
            <div className="flex gap-2">
              <form action={closeOthers}>
                <Button variant="secondary" disabled={pending || others === 0}>Encerrar outras sessões{others ? ` (${others})` : ""}</Button>
              </form>
              <form action={logoutAction}>
                <Button variant="danger"><LogOut /> Sair</Button>
              </form>
            </div>
          </div>
          {state.ok && (
            <p role="status" className="mb-3 flex gap-2 rounded-lg bg-success-soft p-3 text-[13px] font-medium text-success">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {state.message}
            </p>
          )}
          <ul className="divide-y divide-border rounded-xl border border-border">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <Laptop className="size-5 text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{device(s.userAgent)} {s.id === currentSessionId && <Badge tone="success" className="ml-1">Esta sessão</Badge>}</span>
                  <span className="block text-xs text-muted">IP {s.ip ?? "—"} · entrou em {formatDateTime(s.createdAt)} · último uso {formatDateTime(s.lastSeenAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
