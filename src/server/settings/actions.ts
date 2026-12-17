"use server";

import { requireUser } from "../auth/current";
import type { FormState } from "../auth/actions";
import { runAction, str } from "../action-utils";
import { db } from "../db";
import { getRequestInfo } from "../request";
import { addItem, renameItem, setItemActive, type ListKind } from "./lists";

const kindOf = (fd: FormData): ListKind => {
  const k = str(fd, "kind");
  if (k !== "sources" && k !== "services" && k !== "lossReasons") throw new Error("Lista inválida");
  return k;
};

export async function addListItemAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return runAction(() => addItem(db, actor, kindOf(fd), str(fd, "name"), req), { values: { name: str(fd, "name") }, message: "Item adicionado." });
}

export async function renameListItemAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return runAction(() => renameItem(db, actor, kindOf(fd), str(fd, "id"), str(fd, "name"), req), { message: "Nome atualizado." });
}

export async function setListItemActiveAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const active = str(fd, "active") === "true";
  return runAction(() => setItemActive(db, actor, kindOf(fd), str(fd, "id"), active, req), { message: active ? "Item reativado." : "Item desativado." });
}
