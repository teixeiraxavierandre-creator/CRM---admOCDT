"use client";

/*
 * Usuário logado (vindo do servidor, Etapa 5) disponível para os componentes de tela.
 * O perfil exibido é o perfil REAL da conta. Isto organiza a interface; a proteção
 * de dados é feita no servidor (sessão validada em cada requisição; regras por perfil na Etapa 6).
 *
 * `user` é o usuário de TESTE equivalente, usado só pelas telas que ainda mostram
 * dados de demonstração (leads, funil, painel) até a Etapa 7.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DEMO_USER_BY_ROLE, LEADS, USERS, userById, type DemoLead, type DemoUser, type Role } from "@/lib/demo/data";

export type ClientSession = { id: string; name: string; email: string; role: Role; jobTitle: string | null };
type Scope = { leads: DemoLead[]; sellers: DemoUser[] };
type Ctx = { role: Role; user: DemoUser; session: ClientSession; scope: Scope };
const RoleContext = createContext<Ctx | null>(null);

/**
 * `visibleSellerEmails` vem do SERVIDOR (escopo do banco, Etapa 6). As telas de demonstração
 * só mostram leads de vendedores dessa lista — o navegador não decide o que pode ver.
 */
export function RoleProvider({ session, visibleSellerEmails, children }: { session: ClientSession; visibleSellerEmails: string[]; children: ReactNode }) {
  const user = USERS.find((u) => u.email === session.email) ?? userById(DEMO_USER_BY_ROLE[session.role])!;
  const scope = useMemo(() => {
    const allowed = new Set(visibleSellerEmails);
    const sellers = USERS.filter((u) => u.role === "VENDEDOR" && allowed.has(u.email));
    const ids = new Set(sellers.map((u) => u.id));
    return { sellers, leads: LEADS.filter((l) => ids.has(l.ownerId)) };
  }, [visibleSellerEmails]);
  return <RoleContext.Provider value={{ role: session.role, user, session, scope }}>{children}</RoleContext.Provider>;
}

export function useDemoSession() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useDemoSession precisa estar dentro de <RoleProvider>");
  return ctx;
}

export const useSession = () => useDemoSession().session;

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrador", GESTOR: "Gestor", VENDEDOR: "Vendedor" };
