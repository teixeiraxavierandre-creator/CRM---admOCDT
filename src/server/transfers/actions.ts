"use server";

import { requireUser } from "../auth/current";
import type { FormState } from "../auth/actions";
import { runAction, str } from "../action-utils";
import { db } from "../db";
import { getRequestInfo } from "../request";
import { transferLead, transferLeads } from "./service";

export async function transferLeadAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const values = { toUserId: str(fd, "toUserId"), stageId: str(fd, "stageId"), reason: str(fd, "reason") };
  return runAction(() => transferLead(db, actor, str(fd, "leadId"), values, req), {
    values,
    message: "Lead transferido.",
    data: (r) => ({ tasks: String(r.tasks) }),
  });
}

export async function transferLeadsAction(_: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const req = await getRequestInfo();
  const ids = fd.getAll("leadIds").map(String);
  const values = { toUserId: str(fd, "toUserId"), reason: str(fd, "reason") };
  return runAction(() => transferLeads(db, actor, ids, values, req), {
    values,
    message: "Leads transferidos.",
    data: (r) => ({ count: String(r.count), tasks: String(r.tasks), skipped: String(r.skipped) }),
  });
}
