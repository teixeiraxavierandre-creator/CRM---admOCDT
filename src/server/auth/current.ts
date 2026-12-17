import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { io } from "next/cache";
import { db } from "../db";
import { validateSession } from "./service";
import { SESSION_COOKIE, type SessionUser } from "./session-user";

/**
 * Usuário logado na requisição atual (ou null).
 * Consulta o banco a cada requisição: conta desativada ou sessão encerrada perde o acesso na hora.
 * `cache` evita consultar mais de uma vez na mesma requisição.
 */
export const getCurrentSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // A validação usa o relógio e o banco: sempre na hora da requisição, nunca pré-renderizada.
  await io();
  return validateSession(db, token);
});

/** Exige login. Sem sessão válida → /login. Senha provisória → /alterar-senha. */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<SessionUser & { sessionId: string }> {
  const user = await getCurrentSession();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect("/alterar-senha");
  return user;
}

export async function setSessionCookie(token: string, expiresAt: Date, remember: boolean) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript do navegador não lê o cookie
    sameSite: "lax", // bloqueia envio em formulários de outros sites
    secure: process.env.NODE_ENV === "production", // só HTTPS na hospedagem
    path: "/",
    // Sem "manter conectado": cookie de sessão (some ao fechar o navegador); o banco expira em 12h.
    ...(remember ? { expires: expiresAt } : {}),
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}
