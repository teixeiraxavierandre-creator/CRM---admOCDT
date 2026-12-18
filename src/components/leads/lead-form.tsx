"use client";

import { AlertCircle } from "lucide-react";
import { useActionState } from "react";
import { useApp } from "@/components/app/role-context";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import type { FormState } from "@/server/auth/actions";
import { saveLeadAction } from "@/server/leads/actions";
import type { LeadItem } from "@/lib/types";
import { submitKeepingValues } from "@/lib/submit-keeping-values";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const centsToInput = (c: number) => (c ? (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");

/** Cadastro e edição de lead. Validação final sempre no servidor. */
export function LeadForm({ lead, onSaved, onCancel }: { lead?: LeadItem; onSaved: (id: string, message: string) => void; onCancel: () => void }) {
  const { role, ws, sellers } = useApp();
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await saveLeadAction(prev, fd);
    if (r.ok && r.data?.id) onSaved(r.data.id, r.message ?? "Salvo.");
    return r;
  }, {});
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  const val = (k: string, fallback: string | null | undefined) => v?.[k] ?? fallback ?? "";
  const err = (k: string) => ({ "aria-invalid": !!fe[k] || undefined });
  const activeSellers = sellers.filter((s) => s.active);
  // Itens desativados continuam aparecendo no lead que já os usa.
  const withCurrent = (list: { id: string; name: string }[], id: string | null | undefined, name: string | null | undefined) =>
    id && !list.some((o) => o.id === id) ? [...list, { id, name: `${name ?? "—"} (desativado)` }] : list;

  return (
    <form onSubmit={submitKeepingValues(action)} noValidate>
      {lead && <input type="hidden" name="id" value={lead.id} />}
      {state.error && (
        <p role="alert" className="mb-4 flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome completo" htmlFor="lf-name" required error={fe.fullName}>
          <Input id="lf-name" name="fullName" autoFocus defaultValue={val("fullName", lead?.fullName)} placeholder="Nome do contato" {...err("fullName")} />
        </Field>
        <Field label="Empresa" htmlFor="lf-company" error={fe.company}>
          <Input id="lf-company" name="company" defaultValue={val("company", lead?.company)} />
        </Field>
        <Field label="WhatsApp" htmlFor="lf-wpp" error={fe.whatsapp}>
          <Input id="lf-wpp" name="whatsapp" inputMode="tel" defaultValue={val("whatsapp", lead?.whatsapp)} placeholder="(11) 98765-4321" />
        </Field>
        <Field label="Telefone" htmlFor="lf-phone" error={fe.phone}>
          <Input id="lf-phone" name="phone" inputMode="tel" defaultValue={val("phone", lead?.phone)} />
        </Field>
        <Field label="E-mail" htmlFor="lf-email" error={fe.email}>
          <Input id="lf-email" name="email" type="email" defaultValue={val("email", lead?.email)} {...err("email")} />
        </Field>
        <Field label="Segmento" htmlFor="lf-segment">
          <Input id="lf-segment" name="segment" list="lf-segments" defaultValue={val("segment", lead?.segment)} placeholder="Ex.: Restaurantes" />
          <datalist id="lf-segments">{ws.segments.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <div className="grid grid-cols-[1fr_96px] gap-3">
          <Field label="Cidade" htmlFor="lf-city">
            <Input id="lf-city" name="city" defaultValue={val("city", lead?.city)} />
          </Field>
          <Field label="UF" htmlFor="lf-uf" error={fe.state}>
            <Select id="lf-uf" name="state" defaultValue={val("state", lead?.state)}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u}>{u}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Origem do lead" htmlFor="lf-source" error={fe.sourceId}>
          <Select id="lf-source" name="sourceId" defaultValue={val("sourceId", lead?.sourceId)}>
            <option value="">Selecione</option>
            {withCurrent(ws.sources, lead?.sourceId, lead?.source).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Serviço de interesse" htmlFor="lf-service" error={fe.serviceId}>
          <Select id="lf-service" name="serviceId" defaultValue={val("serviceId", lead?.serviceId)}>
            <option value="">Selecione</option>
            {withCurrent(ws.services, lead?.serviceId, lead?.service).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Valor potencial (R$)" htmlFor="lf-value" error={fe.value}>
          <Input id="lf-value" name="value" inputMode="decimal" className="num" defaultValue={val("value", lead ? centsToInput(lead.valueCents) : "")} placeholder="0,00" {...err("value")} />
        </Field>
        {!lead && role !== "VENDEDOR" && (
          <Field label="Vendedor responsável" htmlFor="lf-owner" required error={fe.ownerId}>
            <Select id="lf-owner" name="ownerId" defaultValue={val("ownerId", "")} {...err("ownerId")}>
              <option value="" disabled>{activeSellers.length ? "Selecione o vendedor…" : "Nenhum vendedor ativo"}</option>
              {activeSellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        )}
        <div className="sm:col-span-2">
          <Field label="Observações" htmlFor="lf-notes" error={fe.notes}>
            <Textarea id="lf-notes" name="notes" defaultValue={val("notes", lead?.notes)} placeholder="Contexto do lead, dores, próximos passos…" />
          </Field>
        </div>
      </div>
      <div className="-mx-6 mt-6 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={pending}>{pending ? "Salvando…" : lead ? "Salvar alterações" : "Cadastrar lead"}</Button>
      </div>
    </form>
  );
}
