import type { Prisma, Role } from "@/generated/prisma/client";
import { ForbiddenError } from "../errors";

/**
 * Matriz de permissões (RBAC). Fonte única: telas, ações e testes consultam esta tabela.
 * "O quê" cada perfil pode fazer. "Sobre quais dados" é definido pelos escopos abaixo.
 */
export const PERMISSIONS = {
  "lead.view": ["ADMIN", "GESTOR", "VENDEDOR"], // sempre dentro do escopo
  "lead.create": ["ADMIN", "GESTOR", "VENDEDOR"],
  "lead.edit": ["ADMIN", "GESTOR", "VENDEDOR"],
  "lead.move": ["ADMIN", "GESTOR", "VENDEDOR"],
  "lead.delete": ["ADMIN"], // decisão da Etapa 1: só o Admin exclui (exclusão lógica)
  "lead.transfer": ["ADMIN", "GESTOR"],
  "activity.manage": ["ADMIN", "GESTOR", "VENDEDOR"],
  "pipeline.customize": ["ADMIN", "VENDEDOR"], // cada vendedor personaliza o próprio funil
  "team.view": ["ADMIN", "GESTOR"],
  "transfer.view": ["ADMIN", "GESTOR"],
  "dashboard.team": ["ADMIN", "GESTOR"],
  "user.manage": ["ADMIN"],
  "audit.view": ["ADMIN"],
  "audit.export": ["ADMIN"],
  "settings.lists": ["ADMIN"], // motivos de perda, origens, serviços
  "settings.view": ["ADMIN", "VENDEDOR"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;
export type Actor = { id: string; role: Role };

export function can(actor: Actor, permission: Permission) {
  return (PERMISSIONS[permission] as readonly Role[]).includes(actor.role);
}

export function assertCan(actor: Actor, permission: Permission, message = "Seu perfil não tem permissão para esta ação.") {
  if (!can(actor, permission)) throw new ForbiddenError(message);
}

/* ─────────────── Escopos ───────────────
 * Todo acesso a leads, atividades, funis e vendedores passa por um destes filtros.
 * ADMIN    → todos
 * GESTOR   → somente os vendedores com managerId = gestor (e os leads/funis deles)
 * VENDEDOR → somente ele mesmo (e os próprios leads/funil)
 * Leads excluídos (deletedAt) nunca aparecem.
 */

export function sellerScope(actor: Actor): Prisma.UserWhereInput {
  if (actor.role === "ADMIN") return { role: "VENDEDOR" };
  if (actor.role === "GESTOR") return { role: "VENDEDOR", managerId: actor.id };
  return { role: "VENDEDOR", id: actor.id };
}

export function leadScope(actor: Actor): Prisma.LeadWhereInput {
  if (actor.role === "ADMIN") return { deletedAt: null };
  if (actor.role === "GESTOR") return { deletedAt: null, owner: { is: { managerId: actor.id } } };
  return { deletedAt: null, ownerId: actor.id };
}

export function pipelineScope(actor: Actor): Prisma.PipelineWhereInput {
  return { owner: { is: sellerScope(actor) } };
}

export function activityScope(actor: Actor): Prisma.ActivityWhereInput {
  return { lead: { is: leadScope(actor) } };
}

/** Transferências: Admin vê todas; Gestor vê as que envolvem a equipe dele; Vendedor não acessa. */
export function transferScope(actor: Actor): Prisma.LeadTransferWhereInput {
  if (actor.role === "ADMIN") return {};
  if (actor.role === "GESTOR") return { OR: [{ fromUser: { is: { managerId: actor.id } } }, { toUser: { is: { managerId: actor.id } } }] };
  return { id: "__nenhum__" };
}
