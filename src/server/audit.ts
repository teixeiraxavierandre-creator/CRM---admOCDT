import type { Prisma } from "@/generated/prisma/client";

type DbLike = { auditLog: { create: (args: { data: Prisma.AuditLogUncheckedCreateInput }) => Promise<unknown> } };

export type AuditInput = {
  actorId?: string | null;
  action: string; // ex.: auth.login, user.created
  entityType: string;
  entityId?: string | null;
  summary: string;
  diff?: Prisma.InputJsonValue;
  ip?: string | null;
  userAgent?: string | null;
};

/** Grava um registro de auditoria. Use o mesmo `tx` da alteração para gravar tudo junto. */
export function audit(db: DbLike, input: AuditInput) {
  return db.auditLog.create({ data: { ...input, diff: input.diff ?? undefined } });
}
