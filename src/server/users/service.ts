import { z } from "zod";
import type { PrismaClient, Role } from "@/generated/prisma/client";
import { audit } from "../audit";
import { normalizeEmail, revokeAllSessions } from "../auth/service";
import { hashPassword, passwordProblems } from "../auth/password";
import type { SessionUser } from "../auth/session-user";
import { isPipelineUnused } from "../data/access";
import { DEFAULT_STAGES } from "../defaults";
import { DomainError } from "../errors";
import { assertCan } from "../permissions/policy";

type Db = PrismaClient;
type Req = { ip: string; userAgent: string | null };

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Administrador", GESTOR: "Gestor", VENDEDOR: "Vendedor" };

function assertAdmin(actor: SessionUser) {
  assertCan(actor, "user.manage", "Somente o administrador pode gerenciar usuários.");
}

export const userInputSchema = z.object({
  name: z.string().trim().min(3, "Informe o nome completo.").max(120),
  email: z.email("Informe um e-mail válido.").max(160),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  role: z.enum(["ADMIN", "GESTOR", "VENDEDOR"], { error: "Escolha o perfil de acesso." }),
  managerId: z.string().trim().optional().transform((v) => v || null),
});
export type UserInput = z.input<typeof userInputSchema>;

async function assertValidManager(db: Db, role: Role, managerId: string | null) {
  if (role !== "VENDEDOR") return null;
  if (!managerId) throw new DomainError("Vendedor precisa de um gestor responsável.", "managerId");
  const manager = await db.user.findUnique({ where: { id: managerId } });
  if (!manager || manager.role !== "GESTOR" || !manager.active) throw new DomainError("Escolha um gestor ativo.", "managerId");
  return managerId;
}

/** Garante o funil do vendedor (com as etapas padrão). Não faz nada se já existir. */
async function ensurePipeline(tx: Pick<Db, "pipeline">, ownerId: string) {
  const existing = await tx.pipeline.findUnique({ where: { ownerId } });
  if (existing) return existing;
  return tx.pipeline.create({
    data: { ownerId, stages: { create: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) } },
  });
}

export async function listUsers(db: Db, actor: SessionUser) {
  assertAdmin(actor);
  return db.user.findMany({
    orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
    select: {
      id: true, name: true, email: true, role: true, jobTitle: true, active: true, managerId: true,
      lastLoginAt: true, mustChangePassword: true, isTestData: true, createdAt: true,
      manager: { select: { name: true } },
      _count: { select: { ownedLeads: { where: { deletedAt: null, status: "OPEN" } }, reports: { where: { active: true } } } },
    },
  });
}

export async function createUser(db: Db, actor: SessionUser, raw: UserInput & { password: string }, req: Req) {
  assertAdmin(actor);
  const input = userInputSchema.parse(raw);
  const email = normalizeEmail(input.email);
  const problem = passwordProblems(raw.password);
  if (problem) throw new DomainError(problem, "password");
  if (await db.user.findUnique({ where: { email } })) throw new DomainError("Já existe um usuário com este e-mail.", "email");
  const managerId = await assertValidManager(db, input.role, input.managerId);
  const passwordHash = await hashPassword(raw.password);

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: input.name, email, jobTitle: input.jobTitle, role: input.role, managerId, passwordHash, mustChangePassword: true },
    });
    if (input.role === "VENDEDOR") await ensurePipeline(tx, user.id);
    await audit(tx, {
      actorId: actor.id, action: "user.created", entityType: "Usuário", entityId: user.id,
      summary: `Usuário ${user.name} criado com perfil ${ROLE_LABEL[user.role]}`,
      diff: { email, role: input.role, jobTitle: input.jobTitle, managerId },
      ip: req.ip, userAgent: req.userAgent,
    });
    return user;
  });
}

export async function updateUser(db: Db, actor: SessionUser, userId: string, raw: UserInput, req: Req) {
  assertAdmin(actor);
  const input = userInputSchema.parse(raw);
  const email = normalizeEmail(input.email);
  const before = await db.user.findUnique({ where: { id: userId }, include: { _count: { select: { ownedLeads: { where: { deletedAt: null } }, reports: { where: { active: true } } } } } });
  if (!before) throw new DomainError("Usuário não encontrado.");

  const other = await db.user.findUnique({ where: { email } });
  if (other && other.id !== userId) throw new DomainError("Já existe um usuário com este e-mail.", "email");

  if (before.role !== input.role) {
    if (before.id === actor.id) throw new DomainError("Você não pode alterar o seu próprio perfil de acesso.", "role");
    if (before.role === "VENDEDOR" && before._count.ownedLeads > 0)
      throw new DomainError(`Este vendedor tem ${before._count.ownedLeads} lead(s). Transfira os leads antes de mudar o perfil.`, "role");
    if (before.role === "GESTOR" && before._count.reports > 0)
      throw new DomainError("Este gestor tem vendedores ativos. Defina outro gestor para eles antes.", "role");
  }
  const managerId = await assertValidManager(db, input.role, input.managerId);
  if (managerId === userId) throw new DomainError("Um usuário não pode ser gestor de si mesmo.", "managerId");

  const changes: Record<string, { de: unknown; para: unknown }> = {};
  const next = { name: input.name, email, jobTitle: input.jobTitle, role: input.role, managerId };
  for (const k of Object.keys(next) as (keyof typeof next)[]) {
    if (before[k] !== next[k]) changes[k] = { de: before[k], para: next[k] };
  }
  if (!Object.keys(changes).length) return before;

  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id: userId }, data: next });
    if (input.role === "VENDEDOR") await ensurePipeline(tx, user.id);
    // Deixou de ser vendedor: o funil vazio sai junto (gestor/admin não têm funil). Com histórico, fica guardado.
    if (before.role === "VENDEDOR" && input.role !== "VENDEDOR" && (await isPipelineUnused(tx as never, user.id))) {
      await tx.pipelineStage.deleteMany({ where: { pipeline: { ownerId: user.id } } });
      await tx.pipeline.deleteMany({ where: { ownerId: user.id } });
    }
    // Mudança de perfil: encerra as sessões para as novas permissões valerem imediatamente.
    if (changes.role) await revokeAllSessions(tx, user.id);
    await audit(tx, {
      actorId: actor.id, action: changes.role ? "user.role_changed" : "user.updated", entityType: "Usuário", entityId: user.id,
      summary: changes.role
        ? `Perfil de ${user.name} alterado: ${ROLE_LABEL[before.role]} → ${ROLE_LABEL[user.role]}`
        : `Dados de ${user.name} atualizados`,
      diff: changes as never, ip: req.ip, userAgent: req.userAgent,
    });
    return user;
  });
}

/** Ativa ou desativa uma conta. Ao desativar, todas as sessões caem na hora. */
export async function setUserActive(db: Db, actor: SessionUser, userId: string, active: boolean, req: Req) {
  assertAdmin(actor);
  const user = await db.user.findUnique({ where: { id: userId }, include: { _count: { select: { reports: { where: { active: true } } } } } });
  if (!user) throw new DomainError("Usuário não encontrado.");
  if (user.active === active) return user;
  if (!active) {
    if (user.id === actor.id) throw new DomainError("Você não pode desativar a sua própria conta.");
    if (user.role === "ADMIN" && (await db.user.count({ where: { role: "ADMIN", active: true } })) <= 1)
      throw new DomainError("É preciso manter pelo menos um administrador ativo.");
    if (user.role === "GESTOR" && user._count.reports > 0)
      throw new DomainError("Este gestor tem vendedores ativos. Defina outro gestor para eles antes de desativar.");
  }
  return db.$transaction(async (tx) => {
    const updated = await tx.user.update({ where: { id: userId }, data: { active, deactivatedAt: active ? null : new Date() } });
    const sessions = active ? 0 : await revokeAllSessions(tx, userId);
    await audit(tx, {
      actorId: actor.id, action: active ? "user.reactivated" : "user.deactivated", entityType: "Usuário", entityId: userId,
      summary: active ? `Conta de ${user.name} reativada` : `Conta de ${user.name} desativada (${sessions} sessão(ões) encerrada(s))`,
      ip: req.ip, userAgent: req.userAgent,
    });
    return updated;
  });
}

/** Admin define uma senha temporária. A pessoa troca no próximo acesso e todas as sessões dela caem. */
export async function resetUserPassword(db: Db, actor: SessionUser, userId: string, password: string, req: Req) {
  assertAdmin(actor);
  const problem = passwordProblems(password);
  if (problem) throw new DomainError(problem, "password");
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new DomainError("Usuário não encontrado.");
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: true } });
    await revokeAllSessions(tx, userId);
    await audit(tx, { actorId: actor.id, action: "user.password_reset", entityType: "Usuário", entityId: userId, summary: `Senha de ${user.name} redefinida pelo administrador`, ip: req.ip, userAgent: req.userAgent });
  });
}
