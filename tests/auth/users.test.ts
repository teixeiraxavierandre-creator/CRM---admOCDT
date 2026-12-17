import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/db/create-client";
import { resetRateLimit } from "@/server/auth/rate-limit";
import { authenticate, toSessionUser, validateSession } from "@/server/auth/service";
import { createUser, listUsers, resetUserPassword, setUserActive, updateUser } from "@/server/users/service";
import { TEST_PASSWORD } from "@/server/defaults";

const db = createPrismaClient();
afterAll(async () => {
  // Contas criadas pelos testes também são dados de teste.
  await db.user.updateMany({ where: { email: { endsWith: "@teste.ocdt" } }, data: { isTestData: true } });
  await db.$disconnect();
});
beforeEach(() => resetRateLimit());

const req = { ip: "10.0.0.2", userAgent: "vitest" };
const asUser = async (email: string) => toSessionUser(await db.user.findUniqueOrThrow({ where: { email } }));
const admin = () => asUser("marcos@teste.ocdt");
const gestor = () => asUser("juliana@teste.ocdt");

describe("gestão de usuários", () => {
  it("só o administrador lista e cria usuários", async () => {
    await expect(listUsers(db, await gestor())).rejects.toThrow(/administrador/);
    await expect(createUser(db, await asUser("ana@teste.ocdt"), { name: "Invasor", email: "x@teste.ocdt", role: "ADMIN", password: "SenhaForte123" }, req)).rejects.toThrow();
    expect((await listUsers(db, await admin())).length).toBeGreaterThan(0);
  });

  it("criar vendedor cria o funil dele e exige troca de senha no 1º acesso", async () => {
    const j = await gestor();
    const u = await createUser(db, await admin(), { name: "Novo Vendedor", email: "Novo.Vendedor@teste.ocdt", role: "VENDEDOR", managerId: j.id, password: "SenhaForte123" }, req);
    expect(u.email).toBe("novo.vendedor@teste.ocdt");
    expect(u.mustChangePassword).toBe(true);
    const pipeline = await db.pipeline.findUnique({ where: { ownerId: u.id }, include: { stages: true } });
    expect(pipeline?.stages.length).toBe(8);
    expect(await db.auditLog.count({ where: { action: "user.created", entityId: u.id } })).toBe(1);
  });

  it("recusa e-mail repetido, senha fraca e vendedor sem gestor", async () => {
    const a = await admin();
    await expect(createUser(db, a, { name: "Repetido", email: "ana@teste.ocdt", role: "GESTOR", password: "SenhaForte123" }, req)).rejects.toThrow(/e-mail/);
    await expect(createUser(db, a, { name: "Fraca", email: "fraca@teste.ocdt", role: "GESTOR", password: "123" }, req)).rejects.toThrow();
    await expect(createUser(db, a, { name: "Sem Gestor", email: "semgestor@teste.ocdt", role: "VENDEDOR", password: "SenhaForte123" }, req)).rejects.toThrow(/gestor/);
  });

  it("não deixa o admin desativar a si mesmo nem rebaixar o próprio perfil", async () => {
    const a = await admin();
    await expect(setUserActive(db, a, a.id, false, req)).rejects.toThrow(/própria/);
    await expect(updateUser(db, a, a.id, { name: a.name, email: a.email, role: "GESTOR" }, req)).rejects.toThrow(/próprio/);
  });

  it("não muda o perfil de vendedor com leads (precisa transferir antes)", async () => {
    const ana = await asUser("ana@teste.ocdt");
    await expect(updateUser(db, await admin(), ana.id, { name: ana.name, email: ana.email, role: "GESTOR" }, req)).rejects.toThrow(/Transfira/);
  });

  it("desativar derruba as sessões; reativar permite entrar de novo", async () => {
    const r = await authenticate(db, { email: "bruno@teste.ocdt", password: TEST_PASSWORD, remember: false }, req);
    if (!r.ok) throw new Error(r.error);
    const bruno = await asUser("bruno@teste.ocdt");
    await setUserActive(db, await admin(), bruno.id, false, req);
    expect(await validateSession(db, r.token)).toBeNull();
    expect((await authenticate(db, { email: "bruno@teste.ocdt", password: TEST_PASSWORD, remember: false }, req)).ok).toBe(false);
    await setUserActive(db, await admin(), bruno.id, true, req);
    expect((await authenticate(db, { email: "bruno@teste.ocdt", password: TEST_PASSWORD, remember: false }, req)).ok).toBe(true);
  });

  it("redefinir senha derruba as sessões e força troca no próximo acesso", async () => {
    const r = await authenticate(db, { email: "camila@teste.ocdt", password: TEST_PASSWORD, remember: false }, req);
    if (!r.ok) throw new Error(r.error);
    const camila = await asUser("camila@teste.ocdt");
    await resetUserPassword(db, await admin(), camila.id, "Provisoria2026", req);
    expect(await validateSession(db, r.token)).toBeNull();
    const again = await authenticate(db, { email: "camila@teste.ocdt", password: "Provisoria2026", remember: false }, req);
    expect(again.ok && again.user.mustChangePassword).toBe(true);
  });

  it("mudar o perfil derruba as sessões da pessoa e fica na auditoria", async () => {
    const a = await admin();
    const g = await createUser(db, a, { name: "Gestor Dois", email: "gestor.dois@teste.ocdt", role: "GESTOR", password: "SenhaForte123" }, req);
    const r = await authenticate(db, { email: "gestor.dois@teste.ocdt", password: "SenhaForte123", remember: false }, req);
    if (!r.ok) throw new Error(r.error);
    await updateUser(db, a, g.id, { name: g.name, email: g.email, role: "ADMIN" }, req);
    expect(await validateSession(db, r.token)).toBeNull();
    expect(await db.auditLog.count({ where: { action: "user.role_changed", entityId: g.id } })).toBe(1);
  });
});
