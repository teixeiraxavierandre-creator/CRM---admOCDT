"use client";

import { AlertCircle } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { useApp } from "@/components/app/role-context";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { leadTitle, type LeadItem } from "@/lib/types";
import { moveLeadAction } from "@/server/pipeline/actions";

type Pending = { lead: LeadItem; stageId: string; optimistic?: () => void };

/**
 * Mover lead de etapa (Kanban, botões da ficha, ganho/perdido/reabrir).
 * Etapa "Perdido" abre antes o diálogo de motivo (obrigatório). Tudo é gravado no servidor.
 */
export function useMoveLead(): { move: (lead: LeadItem, stageId: string, optimistic?: () => void) => void; pending: boolean; dialog: ReactNode } {
  const { stageById } = useApp();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [lost, setLost] = useState<Pending | null>(null);

  const run = (p: Pending, opts: { lossReasonId?: string; lossNote?: string } = {}) =>
    new Promise<string | null>((resolve) => {
      start(async () => {
        p.optimistic?.();
        const r = await moveLeadAction(p.lead.id, p.stageId, opts);
        if (!r.ok) {
          const msg = r.error ?? Object.values(r.fieldErrors ?? {})[0] ?? "Não foi possível mover o lead.";
          toast({ tone: "error", title: msg });
          resolve(msg);
          return;
        }
        const to = stageById(p.stageId);
        toast({
          tone: "success",
          title: to?.type === "WON" ? "Venda concluída!" : to?.type === "LOST" ? "Lead marcado como perdido." : `Movido para ${to?.name ?? "a nova etapa"}.`,
          description: leadTitle(p.lead),
        });
        resolve(null);
      });
    });

  const move = (lead: LeadItem, stageId: string, optimistic?: () => void) => {
    if (stageId === lead.stageId) return;
    if (stageById(stageId)?.type === "LOST") setLost({ lead, stageId, optimistic });
    else void run({ lead, stageId, optimistic });
  };

  const dialog = (
    <Modal
      open={!!lost}
      onClose={() => setLost(null)}
      title="Marcar como perdido"
      description={lost ? `${leadTitle(lost.lead)} — escolha o motivo padronizado da perda.` : undefined}
      size="sm"
    >
      {lost && <LossForm onCancel={() => setLost(null)} onConfirm={async (o) => { const err = await run(lost, o); if (!err) setLost(null); return err; }} pending={pending} />}
    </Modal>
  );

  return { move, pending, dialog };
}

function LossForm({ onConfirm, onCancel, pending }: { onConfirm: (o: { lossReasonId: string; lossNote: string }) => Promise<string | null>; onCancel: () => void; pending: boolean }) {
  const { ws } = useApp();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!reason) return setError("Escolha o motivo da perda.");
        setError(await onConfirm({ lossReasonId: reason, lossNote: note }));
      }}
      className="flex flex-col gap-4"
    >
      {error && (
        <p role="alert" className="flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
      <Field label="Motivo da perda" htmlFor="loss-reason" required>
        <Select id="loss-reason" value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} aria-invalid={!!error && !reason || undefined}>
          <option value="" disabled>Selecione…</option>
          {ws.lossReasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
      </Field>
      <Field label="Comentário (opcional)" htmlFor="loss-note">
        <Textarea id="loss-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="min-h-16" placeholder="Ex.: fechou com agência local por preço menor." />
      </Field>
      <div className="-mx-6 mt-2 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="danger" disabled={pending}>{pending ? "Salvando…" : "Marcar como perdido"}</Button>
      </div>
    </form>
  );
}
