import type { Role } from "@/generated/prisma/client";

/** Dados do usuário logado que podem circular pela aplicação (nunca inclui hash de senha). */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  jobTitle: string | null;
  mustChangePassword: boolean;
};

export const SESSION_TTL_SHORT_MS = 12 * 60 * 60 * 1000; // 12 horas (sem "manter conectado")
export const SESSION_TTL_LONG_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias ("manter conectado")
export const SESSION_COOKIE = "ocdt_session";
