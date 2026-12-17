"use client";

import { FlaskConical } from "lucide-react";
import { useApp } from "./role-context";

/** Aviso visível enquanto houver dados de TESTE no banco (marcados como isTestData). */
export function DemoBanner() {
  const { ws } = useApp();
  const testLeads = ws.leads.filter((l) => l.isTestData).length;
  if (!testLeads) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-warning/20 bg-warning-soft px-4 py-2 text-[13px] text-warning md:px-6">
      <FlaskConical className="size-4 shrink-0" />
      <span>
        <strong>Há dados de teste no banco:</strong> {testLeads} lead{testLeads > 1 ? "s" : ""} e as contas @teste.ocdt são fictícios (selo “Teste”). Tudo o que você cadastrar é real e fica gravado.
      </span>
    </div>
  );
}
