"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useComingSoon } from "@/components/ui/toast";
import { SEGMENTS, SERVICES, SOURCES, sellersVisibleTo } from "@/lib/demo/data";
import { useDemoSession } from "./role-context";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

export function NewLeadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { role, user } = useDemoSession();
  const soon = useComingSoon();
  const [error, setError] = useState<string | null>(null);
  const sellers = sellersVisibleTo(role, user.id);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!String(data.get("fullName") ?? "").trim()) {
      setError("Informe o nome do lead.");
      return;
    }
    setError(null);
    onClose();
    soon("Etapa 7", "A gravação de novos leads");
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo lead"
      description="Cadastre o contato e a oportunidade. Campos com * são obrigatórios."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="new-lead-form">Salvar lead</Button>
        </>
      }
    >
      <form id="new-lead-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome completo" htmlFor="nl-name" required error={error ?? undefined}>
          <Input id="nl-name" name="fullName" autoFocus aria-invalid={!!error} placeholder="Ex.: Marina Couto" />
        </Field>
        <Field label="Empresa" htmlFor="nl-company">
          <Input id="nl-company" name="company" placeholder="Ex.: Bistrô Alecrim" />
        </Field>
        <Field label="WhatsApp" htmlFor="nl-wpp">
          <Input id="nl-wpp" name="whatsapp" inputMode="tel" placeholder="(11) 98765-4321" />
        </Field>
        <Field label="Telefone" htmlFor="nl-phone">
          <Input id="nl-phone" name="phone" inputMode="tel" placeholder="(11) 3333-4444" />
        </Field>
        <Field label="E-mail" htmlFor="nl-email">
          <Input id="nl-email" name="email" type="email" placeholder="contato@empresa.com.br" />
        </Field>
        <Field label="Segmento" htmlFor="nl-segment">
          <Select id="nl-segment" name="segment" defaultValue="">
            <option value="" disabled>Selecione</option>
            {SEGMENTS.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-[1fr_96px] gap-3">
          <Field label="Cidade" htmlFor="nl-city">
            <Input id="nl-city" name="city" />
          </Field>
          <Field label="UF" htmlFor="nl-uf">
            <Select id="nl-uf" name="state" defaultValue="SP">
              {UFS.map((u) => <option key={u}>{u}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Origem do lead" htmlFor="nl-source">
          <Select id="nl-source" name="source" defaultValue="">
            <option value="" disabled>Selecione</option>
            {SOURCES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Serviço de interesse" htmlFor="nl-service">
          <Select id="nl-service" name="service" defaultValue="">
            <option value="" disabled>Selecione</option>
            {SERVICES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Valor potencial (R$)" htmlFor="nl-value">
          <Input id="nl-value" name="value" inputMode="decimal" className="num" placeholder="0,00" />
        </Field>
        {role !== "VENDEDOR" && (
          <Field label="Vendedor responsável" htmlFor="nl-owner" required>
            <Select id="nl-owner" name="ownerId" defaultValue={sellers[0]?.id}>
              {sellers.map((s) => <option key={s.id} value={s.id} disabled={!s.active}>{s.name}{!s.active ? " (inativo)" : ""}</option>)}
            </Select>
          </Field>
        )}
        <div className="sm:col-span-2">
          <Field label="Observações" htmlFor="nl-notes">
            <Textarea id="nl-notes" name="notes" placeholder="Contexto do lead, dores, próximos passos…" />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
