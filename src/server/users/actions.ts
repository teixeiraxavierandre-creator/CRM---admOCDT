"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "../auth/current";
import type { FormState } from "../auth/actions";
import { db } from "../db";
import { DomainError, ForbiddenError } from "../errors";
import { getRequestInfo } from "../request";
import { createUser, resetUserPassword, setUserActive, updateUser } from "./service";

function formValues(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    jobTitle: String(formData.get("jobTitle") ?? ""),
    role: String(formData.get("role") ?? "") as "ADMIN" | "GESTOR" | "VENDEDOR",
    managerId: String(formData.get("managerId") ?? ""),
  };
}

async function handle(fn: () => Promise<unknown>, values: Record<string, string>, message: string): Promise<FormState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof DomainError) return { values, ...(e.field ? { fieldErrors: { [e.field]: e.message } } : { error: e.message }) };
    if (e instanceof z.ZodError) return { values, fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) };
    if (e instanceof ForbiddenError) return { error: e.message };
    throw e;
  }
  revalidatePath("/usuarios");
  return { ok: true, message };
}

export async function saveUserAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const values = formValues(formData);
  const id = String(formData.get("id") ?? "");
  return id
    ? handle(() => updateUser(db, actor, id, values, req), values, "Usuário atualizado.")
    : handle(() => createUser(db, actor, { ...values, password: String(formData.get("password") ?? "") }, req), values, "Usuário criado. Na primeira entrada ele vai definir uma nova senha.");
}

export async function setUserActiveAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const active = formData.get("active") === "true";
  return handle(
    () => setUserActive(db, actor, String(formData.get("id")), active, req),
    {},
    active ? "Conta reativada." : "Conta desativada. As sessões abertas foram encerradas.",
  );
}

export async function resetPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return handle(
    () => resetUserPassword(db, actor, String(formData.get("id")), String(formData.get("password") ?? ""), req),
    {},
    "Senha redefinida. A pessoa vai criar uma nova senha no próximo acesso.",
  );
}
