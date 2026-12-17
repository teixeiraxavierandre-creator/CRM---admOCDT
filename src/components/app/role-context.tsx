"use client";

/*
 * Modo demonstração (Etapa 3): permite ver a interface como cada perfil.
 * Isto NÃO é controle de acesso. A partir da Etapa 5 o perfil vem do login,
 * e na Etapa 6 as permissões passam a ser verificadas no servidor.
 */

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { DEMO_USER_BY_ROLE, userById, type DemoUser, type Role } from "@/lib/demo/data";

type Ctx = { role: Role; user: DemoUser; setRole: (r: Role) => void };
const RoleContext = createContext<Ctx | null>(null);
const KEY = "ocdt-demo-role";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function readRole(): Role {
  const saved = window.localStorage.getItem(KEY);
  return saved === "GESTOR" || saved === "VENDEDOR" ? saved : "ADMIN";
}

function setRole(r: Role) {
  window.localStorage.setItem(KEY, r);
  listeners.forEach((l) => l());
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const role = useSyncExternalStore(subscribe, readRole, () => "ADMIN" as Role);
  const user = userById(DEMO_USER_BY_ROLE[role])!;
  return <RoleContext.Provider value={{ role, user, setRole }}>{children}</RoleContext.Provider>;
}

export function useDemoSession() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useDemoSession precisa estar dentro de <RoleProvider>");
  return ctx;
}

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrador", GESTOR: "Gestor", VENDEDOR: "Vendedor" };
