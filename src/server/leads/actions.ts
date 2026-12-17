"use server";

import { requireUser } from "../auth/current";
import type { FormState } from "../auth/actions";
import { runAction, str } from "../action-utils";
import { db } from "../db";
import { getRequestInfo } from "../request";
import { addNote, createActivity, createLead, deleteLead, setActivityDone, updateLead } from "./service";

const LEAD_FIELDS = ["fullName", "company", "whatsapp", "phone", "email", "segment", "city", "state", "sourceId", "serviceId", "value", "notes", "ownerId"] as const;
const leadValues = (fd: FormData) => Object.fromEntries(LEAD_FIELDS.map((k) => [k, str(fd, k)])) as Record<(typeof LEAD_FIELDS)[number], string>;

export async function saveLeadAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const id = str(fd, "id");
  const values = leadValues(fd);
  return id
    ? runAction(() => updateLead(db, actor, id, values, req), { values, message: "Lead atualizado.", data: (l) => ({ id: l.id }) })
    : runAction(() => createLead(db, actor, values, req), { values, message: "Lead cadastrado.", data: (l) => ({ id: l.id }) });
}

export async function addNoteAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return runAction(() => addNote(db, actor, str(fd, "leadId"), str(fd, "body"), req), { message: "Anotação salva." });
}

export async function createActivityAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const values = { type: str(fd, "type"), title: str(fd, "title"), description: str(fd, "description"), date: str(fd, "date"), time: str(fd, "time") };
  const leadId = str(fd, "leadId");
  if (!leadId) return { ok: false, error: "Selecione o lead.", fieldErrors: { leadId: "Selecione o lead." }, values: { ...values, leadId } };
  return runAction(() => createActivity(db, actor, leadId, values as never, req), { values: { ...values, leadId }, message: "Atividade agendada." });
}

export async function toggleActivityAction(activityId: string, done: boolean): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return runAction(() => setActivityDone(db, actor, activityId, done, req), { message: done ? "Atividade concluída." : "Atividade reaberta." });
}

export async function deleteLeadAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return runAction(() => deleteLead(db, actor, str(fd, "id"), req), { message: "Lead excluído." });
}
