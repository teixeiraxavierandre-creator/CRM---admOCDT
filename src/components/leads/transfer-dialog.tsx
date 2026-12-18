"use client";

import { AlertCircle, ArrowRight } from "lucide-react";
import { useActionState, useState } from "react";
import { useApp } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { suggestStage } from "@/lib/transfer";
import { leadTitle, type LeadDetailData } from "@/lib/types";
import type { FormState } from "@/server/auth/actions";
import { transferLeadAction, transferLeadsAction } from "@/server/transfers/actions";
import { submitKeepingValues } from "@/lib/submit-keeping-values";

function ErrorBox({ state }: { state: FormState }) {
  const msg = state.error ?? (state.fieldErrors && !state.fieldErrors.toUserId && !state.fieldErrors.stageId && !state.fieldErrors.reason ? Object.values(state.fieldErrors)[0] : null);
  if (!msg) return null;
  return (
    <p role="alert" className="flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {msg}
    </p>
  );
}

const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

/** Transferência de UM lead: escolhe o vendedor e confirma a etapa sugerida no funil dele. */
export function TransferDialog({ open, onClose, detail }: { open: boolean; onClose: () => void; detail: LeadDetailData }) {
  return (
    <Modal open={open} onClose={onClose} title="Transferir lead" description={`${leadTitle(detail.lead)} sai da carteira de ${detail.ownerName}.`}>
      {open && <TransferForm detail={detail} onDone={onClose} />}
    </Modal>
  );
}

function TransferForm({ detail, onDone }: { detail: LeadDetailData; onDone: () => void }) {
  const { sellers, stagesOf, stageById } = useApp();
  const toast = useToast();
  const { lead } = detail;
  const options = sellers.filter((s) => s.active && s.id !== lead.ownerId);
  const [toUserId, setTo] = useState("");
  const from = stageById(lead.stageId);
  const target = toUserId ? stagesOf(toUserId).filter((s) => s.type === from?.type) : [];
  const suggested = from && toUserId ? suggestStage(from, target) : undefined;
  const [stageId, setStageId] = useState("");
  const chosen = stageId && target.some((s) => s.id === stageId) ? stageId : (suggested?.id ?? "");
  const toName = options.find((o) => o.id === toUserId)?.name;
  const open = detail.activities.filter((a) => !a.doneAt).length;

  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await transferLeadAction(prev, fd);
    if (r.ok) {
      toast({ tone: "success", title: `Lead transferido para ${toName}.`, description: r.data?.tasks !== "0" ? `${plural(Number(r.data?.tasks), "tarefa foi junto", "tarefas foram junto")}.` : undefined });
      onDone();
    }
    return r;
  }, {});
  const fe = state.fieldErrors ?? {};

  if (!options.length) return <p className="text-sm text-muted">Não há outro vendedor ativo na sua equipe para receber este lead.</p>;

  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="leadId" value={lead.id} />
      <ErrorBox state={state} />
      <Field label="Novo vendedor" htmlFor="tr-to" required error={fe.toUserId}>
        <Select id="tr-to" name="toUserId" value={toUserId} onChange={(e) => { setTo(e.target.value); setStageId(""); }}>
          <option value="" disabled>Selecione o vendedor…</option>
          {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      {toUserId && (
        <Field label={`Etapa no funil de ${toName}`} htmlFor="tr-stage" required error={fe.stageId} hint={suggested && chosen === suggested.id ? (suggested.name.toLowerCase() === from?.name.toLowerCase() ? "Sugestão: etapa de mesmo nome." : `Não há “${from?.name}” neste funil; sugerimos a primeira etapa.`) : undefined}>
          <Select id="tr-stage" name="stageId" value={chosen} onChange={(e) => setStageId(e.target.value)}>
            {target.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label="Motivo (opcional)" htmlFor="tr-reason" error={fe.reason}>
        <Textarea id="tr-reason" name="reason" maxLength={300} defaultValue={state.values?.reason} className="min-h-16" placeholder="Ex.: redistribuição da carteira, férias, especialista no segmento…" />
      </Field>
      <div className="rounded-xl bg-surface-muted p-4 text-sm">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <Avatar name={detail.ownerName} size={22} /> {detail.ownerName}
          <ArrowRight className="size-4 text-subtle" />
          {toName ? <><Avatar name={toName} size={22} /> {toName}</> : <span className="text-muted">novo vendedor</span>}
        </p>
        <ul className="mt-2 list-disc pl-5 text-[13px] text-muted">
          <li>Vai junto: histórico ({plural(detail.timeline.length, "registro", "registros")}), {plural(detail.notes.length, "anotação", "anotações")} e {plural(detail.activities.length, "atividade", "atividades")}.</li>
          <li>{open ? `${plural(open, "tarefa em aberto passa", "tarefas em aberto passam")} para o novo vendedor.` : "Nenhuma tarefa em aberto."}</li>
          <li>{detail.ownerName} perde o acesso a este lead imediatamente.</li>
        </ul>
      </div>
      <div className="-mx-6 mt-2 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={pending || !toUserId}>{pending ? "Transferindo…" : "Transferir lead"}</Button>
      </div>
    </form>
  );
}

/** Transferência em lote (lista de leads). Tudo ou nada; a etapa de cada lead é convertida pela sugestão. */
export function BulkTransferDialog({ open, onClose, leadIds, onDone }: { open: boolean; onClose: () => void; leadIds: string[]; onDone: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={`Transferir ${plural(leadIds.length, "lead", "leads")}`} description="Cada lead vai para a etapa de mesmo nome no funil do novo vendedor (ou para a primeira etapa, se não houver)." size="sm">
      {open && <BulkForm leadIds={leadIds} onDone={() => { onDone(); onClose(); }} onCancel={onClose} />}
    </Modal>
  );
}

function BulkForm({ leadIds, onDone, onCancel }: { leadIds: string[]; onDone: () => void; onCancel: () => void }) {
  const { sellers } = useApp();
  const toast = useToast();
  const options = sellers.filter((s) => s.active);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await transferLeadsAction(prev, fd);
    if (r.ok) {
      const skipped = Number(r.data?.skipped ?? 0);
      toast({
        tone: "success",
        title: `${plural(Number(r.data?.count), "lead transferido", "leads transferidos")}.`,
        description: [`${plural(Number(r.data?.tasks), "tarefa reatribuída", "tarefas reatribuídas")}`, skipped ? `${skipped} já era${skipped > 1 ? "m" : ""} do vendedor escolhido` : null].filter(Boolean).join(" · "),
      });
      onDone();
    }
    return r;
  }, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-col gap-4" noValidate>
      {leadIds.map((id) => <input key={id} type="hidden" name="leadIds" value={id} />)}
      <ErrorBox state={state} />
      <Field label="Novo vendedor" htmlFor="btr-to" required error={fe.toUserId}>
        <Select id="btr-to" name="toUserId" defaultValue={state.values?.toUserId ?? ""}>
          <option value="" disabled>Selecione o vendedor…</option>
          {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      <Field label="Motivo (opcional)" htmlFor="btr-reason" error={fe.reason}>
        <Textarea id="btr-reason" name="reason" maxLength={300} defaultValue={state.values?.reason} className="min-h-16" />
      </Field>
      <p className="text-[13px] text-muted">Histórico, anotações e atividades vão junto. Tarefas em aberto passam para o novo vendedor. O vendedor anterior perde o acesso na hora. Se algum lead falhar, nenhum é transferido.</p>
      <div className="-mx-6 mt-2 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={pending}>{pending ? "Transferindo…" : "Transferir"}</Button>
      </div>
    </form>
  );
}
