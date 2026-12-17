"use client";

/*
 * Usuário logado (vindo do servidor, Etapa 5) disponível para os componentes de tela.
 * O perfil exibido é o perfil REAL da conta. Isto organiza a interface; a proteção
 * de dados é feita no servidor (sessão validada em cada requisição; regras por perfil na Etapa 6).
 *
 * `user` é o usuário de TESTE equivalente, usado só pelas telas que ainda mostram
 * dados de demonstração (leads, funil, painel) até a Etapa 7.
 */

import { createContext, useContext, type ReactNode } from "react";
import { DEMO_USER_BY_ROLE, USERS, userById, type DemoUser, type Role } from "@/lib/demo/data";

export type ClientSession = { id: string; name: string; email: string; role: Role; jobTitle: string | null };
type Ctx = { role: Role; user: DemoUser; session: ClientSession };
const RoleContext = createContext<Ctx | null>(null);

export function RoleProvider({ session, children }: { session: ClientSession; children: ReactNode }) {
  const user = USERS.find((u) => u.email === session.email) ?? userById(DEMO_USER_BY_ROLE[session.role])!;
  return <RoleContext.Provider value={{ role: session.role, user, session }}>{children}</RoleContext.Provider>;
}

export function useDemoSession() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useDemoSession precisa estar dentro de <RoleProvider>");
  return ctx;
}

export const useSession = () => useDemoSession().session;

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrador", GESTOR: "Gestor", VENDEDOR: "Vendedor" };
