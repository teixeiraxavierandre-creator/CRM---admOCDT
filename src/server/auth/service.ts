import type { PrismaClient } from "@/generated/prisma/client";
import { audit } from "../audit";
import { DomainError } from "../errors";
import { hashPassword, passwordProblems, verifyDummy, verifyPassword } from "./password";
import { loginBlockedFor, registerLoginFailure, registerLoginSuccess } from "./rate-limit";
import { SESSION_TTL_LONG_MS, SESSION_TTL_SHORT_MS, type SessionUser } from "./session-user";
import { generateSessionToken, hashToken } from "./tokens";

type Db = PrismaClient;
type RequestInfo = { ip: string; userAgent: string | null };

export const LOGIN_GENERIC_ERROR = "E-mail ou senha incorretos.";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function toSessionUser(u: { id: string; name: string; email: string; role: SessionUser["role"]; jobTitle: string | null; mustChangePassword: boolean }): SessionUser {
  return { id: u.id, name: u.name, email: u.email, role: u.role, jobTitle: u.jobTitle, mustChangePassword: u.mustChangePassword };
}

export async function createSession(db: Db, userId: string, remember: boolean, req: RequestInfo) {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + (remember ? SESSION_TTL_LONG_MS : SESSION_TTL_SHORT_MS));
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt, ip: req.ip, userAgent: req.userAgent } });
  return { token, expiresAt };
}

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date; remember: boolean; user: SessionUser }
  | { ok: false; error: string };

/** Valida e-mail e senha, aplica o limite de tentativas, registra auditoria e cria a sessão. */
export async function authenticate(
  db: Db,
  input: { email: string; password: string; remember: boolean },
  req: RequestInfo,
): Promise<LoginResult> {
  const email = normalizeEmail(input.email);

  const blocked = loginBlockedFor(email, req.ip);
  if (blocked) {
    return { ok: false, error: `Muitas tentativas. Tente novamente em ${blocked} minuto${blocked > 1 ? "s" : ""}.` };
  }

  const user = await db.user.findUnique({ where: { email } });
  const valid = user ? await verifyPassword(user.passwordHash, input.password) : await verifyDummy(input.password);

  if (!user || !valid) {
    registerLoginFailure(email, req.ip);
    await audit(db, {
      actorId: user?.id ?? null,
      action: "auth.login_failed",
      entityType: "Sessão",
      summary: `Tentativa de login falhou para ${email}`,
      ip: req.ip,
      userAgent: req.userAgent,
    });
    return { ok: false, error: LOGIN_GENERIC_ERROR };
  }

  if (!user.active) {
    await audit(db, { actorId: user.id, action: "auth.login_blocked", entityType: "Sessão", summary: "Login recusado: conta desativada", ip: req.ip, userAgent: req.userAgent });
    return { ok: false, error: "Sua conta está desativada. Fale com o administrador." };
  }

  registerLoginSuccess(email, req.ip);
  const { token, expiresAt } = await createSession(db, user.id, input.remember, req);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit(db, { actorId: user.id, action: "auth.login", entityType: "Sessão", summary: "Login realizado", ip: req.ip, userAgent: req.userAgent });
  return { ok: true, token, expiresAt, remember: input.remember, user: toSessionUser(user) };
}

/**
 * Valida o token do cookie. Retorna null se a sessão não existir, tiver expirado
 * ou se o usuário estiver desativado — nesses casos o acesso cai na hora.
 */
export async function validateSession(db: Db, token: string | undefined): Promise<(SessionUser & { sessionId: string }) | null> {
  if (!token) return null;
  const id = hashToken(token);
  const session = await db.session.findUnique({ where: { id }, include: { user: true } });
  if (!session) return null;
  const now = new Date();
  if (session.expiresAt <= now || !session.user.active) {
    await db.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  // Atualiza "visto por último" no máximo a cada 5 minutos (evita gravar a cada clique).
  if (now.getTime() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await db.session.update({ where: { id }, data: { lastSeenAt: now } }).catch(() => {});
  }
  return { ...toSessionUser(session.user), sessionId: id };
}

export async function revokeSession(db: Db, token: string | undefined, req?: RequestInfo) {
  if (!token) return;
  const id = hashToken(token);
  const session = await db.session.findUnique({ where: { id } });
  if (!session) return;
  await db.session.delete({ where: { id } });
  await audit(db, { actorId: session.userId, action: "auth.logout", entityType: "Sessão", summary: "Logout", ip: req?.ip, userAgent: req?.userAgent });
}

export async function revokeAllSessions(db: Pick<Db, "session">, userId: string, exceptSessionId?: string) {
  const { count } = await db.session.deleteMany({ where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) } });
  return count;
}

/** Troca a própria senha. Encerra todas as outras sessões do usuário. */
export async function changeOwnPassword(
  db: Db,
  actor: { id: string; sessionId: string },
  input: { current: string; next: string; confirm: string },
  req: RequestInfo,
) {
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (!(await verifyPassword(user.passwordHash, input.current))) throw new DomainError("Senha atual incorreta.", "current");
  const problem = passwordProblems(input.next);
  if (problem) throw new DomainError(problem, "next");
  if (input.next !== input.confirm) throw new DomainError("A confirmação não confere com a nova senha.", "confirm");
  if (input.next === input.current) throw new DomainError("A nova senha precisa ser diferente da atual.", "next");

  const passwordHash = await hashPassword(input.next);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false } });
    await revokeAllSessions(tx, user.id, actor.sessionId);
    await audit(tx, { actorId: user.id, action: "user.password_changed", entityType: "Usuário", entityId: user.id, summary: `${user.name} alterou a própria senha`, ip: req.ip, userAgent: req.userAgent });
  });
}

/** Sessões abertas do usuário (para a tela "Minha conta"). Nunca devolve o token. */
export async function listOwnSessions(db: Db, userId: string) {
  return db.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, ip: true, userAgent: true },
  });
}
