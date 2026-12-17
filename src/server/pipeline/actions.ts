"use server";

import { requireUser } from "../auth/current";
import type { FormState } from "../auth/actions";
import { runAction } from "../action-utils";
import { db } from "../db";
import { getRequestInfo } from "../request";
import { moveLead, saveStages, type StagesInput } from "./service";

/** Move um lead (Kanban, botões da ficha, ganho/perdido/reabrir). */
export async function moveLeadAction(leadId: string, stageId: string, opts: { lossReasonId?: string; lossNote?: string } = {}): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  return runAction(() => moveLead(db, actor, String(leadId), String(stageId), opts, req), {
    values: { lossReasonId: opts.lossReasonId ?? "", lossNote: opts.lossNote ?? "" },
    message: "Lead movido.",
  });
}

/** Salva as etapas em andamento do funil de um vendedor. */
export async function saveStagesAction(ownerId: string, stages: StagesInput): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const r = await runAction(() => saveStages(db, actor, String(ownerId), stages, req), { message: "Funil salvo." });
  // Erros de validação de uma lista viram uma mensagem única.
  if (r.fieldErrors && !r.error) return { ...r, error: Object.values(r.fieldErrors)[0] };
  return r;
}

