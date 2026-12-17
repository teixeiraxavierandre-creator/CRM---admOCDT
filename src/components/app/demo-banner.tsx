"use client";

import { FlaskConical } from "lucide-react";
import type { Role } from "@/lib/demo/data";
import { ROLE_LABEL, useDemoSession } from "./role-context";

export function DemoBanner() {
  const { role, setRole } = useDemoSession();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-warning/20 bg-warning-soft px-4 py-2 text-[13px] text-warning md:px-6">
      <FlaskConical className="size-4 shrink-0" />
      <span>
        <strong>Modo demonstração:</strong> todos os nomes e valores são <strong>dados de teste</strong> e nada é gravado ainda.
      </span>
      <label className="flex items-center gap-1.5 md:hidden">
        <span className="font-semibold">Ver como:</span>
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="bg-transparent font-bold" aria-label="Ver o sistema como o perfil">
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </label>
    </div>
  );
}
