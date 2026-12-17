"use client";

/*
 * Dados do usuário logado e do espaço de trabalho dele, entregues pelo SERVIDOR a cada requisição.
 * Tudo aqui já vem filtrado pelo escopo do perfil (src/server/data/workspace.ts):
 * o navegador não recebe leads, atividades ou vendedores fora do alcance da pessoa.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { LeadItem, Role, StageItem, UserItem, Workspace } from "@/lib/types";

export type ClientSession = { id: string; name: string; email: string; role: Role; jobTitle: string | null };

type Ctx = {
  role: Role;
  session: ClientSession;
  ws: Workspace;
  /** Vendedores visíveis (inclui inativos, para histórico). */
  sellers: UserItem[];
  userById: (id: string) => UserItem | undefined;
  userName: (id: string) => string;
  stageById: (id: string) => StageItem | undefined;
  leadById: (id: string) => LeadItem | undefined;
  /** Etapas do funil de um vendedor, em ordem. */
  stagesOf: (ownerId: string) => StageItem[];
};

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ session, workspace, children }: { session: ClientSession; workspace: Workspace; children: ReactNode }) {
  const value = useMemo<Ctx>(() => {
    const users = new Map(workspace.users.map((u) => [u.id, u]));
    const stages = new Map(workspace.stages.map((s) => [s.id, s]));
    const leads = new Map(workspace.leads.map((l) => [l.id, l]));
    return {
      role: session.role,
      session,
      ws: workspace,
      sellers: workspace.users.filter((u) => u.role === "VENDEDOR" && (session.role !== "VENDEDOR" || u.id === session.id)),
      userById: (id) => users.get(id),
      userName: (id) => users.get(id)?.name ?? "—",
      stageById: (id) => stages.get(id),
      leadById: (id) => leads.get(id),
      stagesOf: (ownerId) => workspace.stages.filter((s) => s.ownerId === ownerId).sort((a, b) => a.order - b.order),
    };
  }, [session, workspace]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp precisa estar dentro de <AppProvider>");
  return ctx;
}

export const useSession = () => useApp().session;

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrador", GESTOR: "Gestor", VENDEDOR: "Vendedor" };
