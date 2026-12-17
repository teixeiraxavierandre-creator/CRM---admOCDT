"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "../db";
import { DomainError } from "../errors";
import { getRequestInfo } from "../request";
import { clearSessionCookie, getSessionToken, requireUser, setSessionCookie } from "./current";
import { audit } from "../audit";
import { authenticate, changeOwnPassword, revokeAllSessions, revokeSession } from "./service";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean; message?: string; values?: Record<string, string>; data?: Record<string, string> };

/** Só aceita redirecionar para caminhos internos (evita "open redirect"). */
function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/dashboard";
}

const loginSchema = z.object({
  email: z.string().trim().min(1, "Informe o e-mail.").max(160),
  password: z.string().min(1, "Informe a senha.").max(128),
});

export async function loginAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) {
    return { values, fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  }
  const remember = formData.get("remember") === "on";
  const result = await authenticate(db, { ...parsed.data, remember }, await getRequestInfo());
  if (!result.ok) return { error: result.error, values };

  await setSessionCookie(result.token, result.expiresAt, remember);
  redirect(result.user.mustChangePassword ? "/alterar-senha" : safeNext(formData.get("next")));
}

export async function logoutAction() {
  await revokeSession(db, await getSessionToken(), await getRequestInfo());
  await clearSessionCookie();
  redirect("/login");
}

/** Encerra as sessões em outros navegadores/dispositivos, mantendo a atual. */
export async function logoutOtherSessionsAction(): Promise<FormState> {
  const user = await requireUser();
  const count = await revokeAllSessions(db, user.id, user.sessionId);
  if (count) {
    const req = await getRequestInfo();
    await audit(db, { actorId: user.id, action: "auth.sessions_revoked", entityType: "Sessão", summary: `${user.name} encerrou ${count} outra(s) sessão(ões)`, ip: req.ip, userAgent: req.userAgent });
  }
  return { ok: true, message: count ? `${count} outra(s) sessão(ões) encerrada(s).` : "Não havia outras sessões abertas." };
}

export async function changePasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser({ allowPasswordChange: true });
  const input = {
    current: String(formData.get("current") ?? ""),
    next: String(formData.get("next") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  };
  try {
    await changeOwnPassword(db, user, input, await getRequestInfo());
  } catch (e) {
    if (e instanceof DomainError) return { fieldErrors: { [e.field ?? "next"]: e.message } };
    throw e;
  }
  if (formData.get("redirectTo") === "dashboard") redirect("/dashboard");
  return { ok: true, message: "Senha alterada. As outras sessões foram encerradas." };
}
