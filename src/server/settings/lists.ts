/** Listas configuráveis pelo Admin: origens de lead, serviços e motivos de perda. */
import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { audit } from "../audit";
import { DomainError } from "../errors";
import { assertCan, type Actor } from "../permissions/policy";

type Db = PrismaClient;
type Req = { ip: string; userAgent: string | null };
export type ListKind = "sources" | "services" | "lossReasons";
const LABEL: Record<ListKind, string> = { sources: "Origem", services: "Serviço", lossReasons: "Motivo de perda" };

function table(db: Pick<Db, "leadSource" | "service" | "lossReason">, kind: ListKind) {
  // Os três modelos têm o mesmo formato (id, name, active, position).
  return (kind === "sources" ? db.leadSource : kind === "services" ? db.service : db.lossReason) as unknown as Db["leadSource"];
}

const nameSchema = z.string().trim().min(2, "Mínimo de 2 caracteres.").max(60, "Máximo de 60 caracteres.");

export async function listAll(db: Db, actor: Actor, kind: ListKind) {
  assertCan(actor, "settings.lists");
  return table(db, kind).findMany({ orderBy: [{ active: "desc" }, { position: "asc" }, { name: "asc" }], select: { id: true, name: true, active: true } });
}

export async function addItem(db: Db, actor: Actor, kind: ListKind, rawName: string, req: Req) {
  assertCan(actor, "settings.lists");
  const name = nameSchema.parse(rawName);
  const t = table(db, kind);
  if (await t.findUnique({ where: { name } })) throw new DomainError("Já existe um item com este nome.", "name");
  const position = (await t.count()) + 1;
  const item = await t.create({ data: { name, position } });
  await audit(db, { actorId: actor.id, action: "settings.list_item_added", entityType: LABEL[kind], entityId: item.id, summary: `${LABEL[kind]} adicionado: ${name}`, ip: req.ip, userAgent: req.userAgent });
  return item;
}

export async function renameItem(db: Db, actor: Actor, kind: ListKind, id: string, rawName: string, req: Req) {
  assertCan(actor, "settings.lists");
  const name = nameSchema.parse(rawName);
  const t = table(db, kind);
  const before = await t.findUnique({ where: { id } });
  if (!before) throw new DomainError("Item não encontrado.");
  if (before.name === name) return before;
  const clash = await t.findUnique({ where: { name } });
  if (clash && clash.id !== id) throw new DomainError("Já existe um item com este nome.", "name");
  const item = await t.update({ where: { id }, data: { name } });
  await audit(db, { actorId: actor.id, action: "settings.list_item_renamed", entityType: LABEL[kind], entityId: id, summary: `${LABEL[kind]} renomeado: ${before.name} → ${name}`, ip: req.ip, userAgent: req.userAgent });
  return item;
}

/** Desativar não apaga: os leads antigos continuam mostrando o item; ele só some das opções novas. */
export async function setItemActive(db: Db, actor: Actor, kind: ListKind, id: string, active: boolean, req: Req) {
  assertCan(actor, "settings.lists");
  const t = table(db, kind);
  if (!(await t.findUnique({ where: { id } }))) throw new DomainError("Item não encontrado.");
  const item = await t.update({ where: { id }, data: { active } });
  if (!active && (await t.count({ where: { active: true } })) === 0) {
    await t.update({ where: { id }, data: { active: true } });
    throw new DomainError("Mantenha pelo menos um item ativo.");
  }
  await audit(db, { actorId: actor.id, action: active ? "settings.list_item_enabled" : "settings.list_item_disabled", entityType: LABEL[kind], entityId: id, summary: `${LABEL[kind]} ${active ? "reativado" : "desativado"}: ${item.name}`, ip: req.ip, userAgent: req.userAgent });
  return item;
}
