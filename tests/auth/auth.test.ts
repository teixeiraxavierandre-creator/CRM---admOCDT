import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { hashPassword, passwordProblems, verifyPassword } from "@/server/auth/password";
import { loginBlockedFor, registerLoginFailure, resetRateLimit } from "@/server/auth/rate-limit";
import { authenticate, changeOwnPassword, LOGIN_GENERIC_ERROR, revokeSession, toSessionUser, validateSession } from "@/server/auth/service";
import { hashToken } from "@/server/auth/tokens";
import { TEST_PASSWORD } from "@/server/defaults";

const db = createPrismaClient();
afterAll(() => db.$disconnect());
beforeEach(() => resetRateLimit());

const req = { ip: "10.0.0.1", userAgent: "vitest" };
const login = (email: string, password: string, remember = false) => authenticate(db, { email, password, remember }, req);

async function makeUser(email: string, password = "SenhaForte123", extra: Record<string, unknown> = {}) {
  return db.user.create({ data: { name: "Pessoa Teste", email, passwordHash: await hashPassword(password), role: "GESTOR", mustChangePassword: false, isTestData: true, ...extra } });
}

describe("senhas", () => {
  it("guarda como Argon2id e confere corretamente", async () => {
    const hash = await hashPassword("SenhaForte123");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "SenhaForte123")).toBe(true);
    expect(await verifyPassword(hash, "senhaforte123")).toBe(false);
  });
  it("aplica as regras mínimas", () => {
    expect(passwordProblems("curta1")).toBeTruthy();
    expect(passwordProblems("somenteletras")).toBeTruthy();
    expect(passwordProblems("1234567890")).toBeTruthy();
    expect(passwordProblems("SenhaForte123")).toBeNull();
  });
});

describe("login", () => {
  it("conta de teste entra com a senha de teste", async () => {
    const r = await login("ana@teste.ocdt", TEST_PASSWORD);
    expect(r.ok).toBe(true);
  });

  it("e-mail inexistente e senha errada recebem a MESMA mensagem genérica", async () => {
    const a = await login("ninguem@teste.ocdt", "qualquer123");
    const b = await login("ana@teste.ocdt", "senhaerrada123");
    expect(a).toEqual({ ok: false, error: LOGIN_GENERIC_ERROR });
    expect(b).toEqual({ ok: false, error: LOGIN_GENERIC_ERROR });
  });

  it("aceita e-mail com maiúsculas e espaços", async () => {
    expect((await login("  ANA@teste.ocdt ", TEST_PASSWORD)).ok).toBe(true);
  });

  it("cria sessão no banco guardando só o hash do token", async () => {
    const r = await login("ana@teste.ocdt", TEST_PASSWORD);
    if (!r.ok) throw new Error(r.error);
    expect(await db.session.findUnique({ where: { id: r.token } })).toBeNull();
    expect(await db.session.findUnique({ where: { id: hashToken(r.token) } })).not.toBeNull();
  });

  it("'manter conectado' dura 30 dias; sem ele, 12 horas", async () => {
    const short = await login("ana@teste.ocdt", TEST_PASSWORD, false);
    const long = await login("ana@teste.ocdt", TEST_PASSWORD, true);
    if (!short.ok || !long.ok) throw new Error("login falhou");
    const h = (d: Date) => (d.getTime() - Date.now()) / 3_600_000;
    expect(h(short.expiresAt)).toBeGreaterThan(11.9);
    expect(h(short.expiresAt)).toBeLessThanOrEqual(12);
    expect(h(long.expiresAt)).toBeGreaterThan(24 * 29.9);
  });

  it("bloqueia após 5 senhas erradas, mesmo que a 6ª esteja certa", async () => {
    for (let i = 0; i < 5; i++) await login("bruno@teste.ocdt", "errada12345");
    const r = await login("bruno@teste.ocdt", TEST_PASSWORD);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Muitas tentativas/);
  });

  it("bloqueio por IP após 30 erros com e-mails variados", () => {
    for (let i = 0; i < 30; i++) registerLoginFailure(`x${i}@a.com`, "10.9.9.9");
    expect(loginBlockedFor("outro@a.com", "10.9.9.9")).toBeGreaterThan(0);
    expect(loginBlockedFor("outro@a.com", "10.9.9.8")).toBe(0);
  });

  it("conta desativada não entra (só avisa depois de a senha estar certa)", async () => {
    const r = await login("diego@teste.ocdt", TEST_PASSWORD);
    expect(r).toEqual({ ok: false, error: "Sua conta está desativada. Fale com o administrador." });
    expect(await login("diego@teste.ocdt", "errada12345")).toEqual({ ok: false, error: LOGIN_GENERIC_ERROR });
  });

  it("registra login e tentativa falha na auditoria", async () => {
    const before = await db.auditLog.count({ where: { action: { in: ["auth.login", "auth.login_failed"] } } });
    await login("ana@teste.ocdt", TEST_PASSWORD);
    await login("ana@teste.ocdt", "errada12345");
    expect(await db.auditLog.count({ where: { action: { in: ["auth.login", "auth.login_failed"] } } })).toBe(before + 2);
  });
});

describe("sessão", () => {
  it("token válido devolve o usuário; token inventado devolve null", async () => {
    const r = await login("camila@teste.ocdt", TEST_PASSWORD);
    if (!r.ok) throw new Error(r.error);
    expect((await validateSession(db, r.token))?.email).toBe("camila@teste.ocdt");
    expect(await validateSession(db, "token-inventado")).toBeNull();
    expect(await validateSession(db, undefined)).toBeNull();
  });

  it("sessão expirada é recusada e apagada", async () => {
    const r = await login("camila@teste.ocdt", TEST_PASSWORD);
    if (!r.ok) throw new Error(r.error);
    await db.session.update({ where: { id: hashToken(r.token) }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await validateSession(db, r.token)).toBeNull();
    expect(await db.session.findUnique({ where: { id: hashToken(r.token) } })).toBeNull();
  });

  it("desativar a conta derruba a sessão aberta na hora", async () => {
    await makeUser("sessao.ativa@teste.ocdt");
    const r = await login("sessao.ativa@teste.ocdt", "SenhaForte123");
    if (!r.ok) throw new Error(r.error);
    await db.user.update({ where: { email: "sessao.ativa@teste.ocdt" }, data: { active: false } });
    expect(await validateSession(db, r.token)).toBeNull();
  });

  it("logout apaga a sessão", async () => {
    const r = await login("camila@teste.ocdt", TEST_PASSWORD);
    if (!r.ok) throw new Error(r.error);
    await revokeSession(db, r.token, req);
    expect(await validateSession(db, r.token)).toBeNull();
  });
});

describe("troca de senha", () => {
  it("exige a senha atual, valida a nova e derruba as outras sessões", async () => {
    const u = await makeUser("troca.senha@teste.ocdt");
    const s1 = await login("troca.senha@teste.ocdt", "SenhaForte123");
    const s2 = await login("troca.senha@teste.ocdt", "SenhaForte123");
    if (!s1.ok || !s2.ok) throw new Error("login falhou");
    const me = { ...toSessionUser(u), sessionId: hashToken(s1.token) };

    await expect(changeOwnPassword(db, me, { current: "errada12345", next: "NovaSenha456", confirm: "NovaSenha456" }, req)).rejects.toThrow();
    await expect(changeOwnPassword(db, me, { current: "SenhaForte123", next: "fraca", confirm: "fraca" }, req)).rejects.toThrow();
    await expect(changeOwnPassword(db, me, { current: "SenhaForte123", next: "NovaSenha456", confirm: "Outra456789" }, req)).rejects.toThrow();

    await changeOwnPassword(db, me, { current: "SenhaForte123", next: "NovaSenha456", confirm: "NovaSenha456" }, req);
    expect(await validateSession(db, s1.token)).not.toBeNull();
    expect(await validateSession(db, s2.token)).toBeNull();
    expect((await login("troca.senha@teste.ocdt", "SenhaForte123")).ok).toBe(false);
    expect((await login("troca.senha@teste.ocdt", "NovaSenha456")).ok).toBe(true);
  });
});
