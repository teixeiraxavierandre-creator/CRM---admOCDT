"use client";

import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { NewLeadDialog } from "@/components/app/new-lead-dialog";
import { useApp } from "@/components/app/role-context";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { openActivities, stageColumns, summarize } from "@/lib/metrics";
import { formatBRL } from "@/lib/format";
import { LeadCard } from "./lead-card";

export function PipelineBoard() {
  const { role, session: user, ws, sellers, stagesOf } = useApp();
  const [seller, setSeller] = useState<string>("all");
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [showClosed, setShowClosed] = useState(true);
  const [newLead, setNewLead] = useState(false);

  const effectiveSeller = role === "VENDEDOR" ? user.id : seller;

  const leads = useMemo(() => {
    const term = q.trim().toLowerCase();
    return ws.leads.filter(
      (l) =>
        (effectiveSeller === "all" || l.ownerId === effectiveSeller) &&
        (!source || l.sourceId === source) &&
        (!term || [l.fullName, l.company, l.email, l.whatsapp].filter(Boolean).join(" ").toLowerCase().includes(term)),
    );
  }, [ws.leads, effectiveSeller, source, q]);

  const acts = openActivities(leads, ws.activities);
  const stats = summarize(leads);
    // Cada vendedor tem o próprio funil; na visão "todos", etapas de mesmo nome viram uma coluna.
  const stages = stageColumns(effectiveSeller === "all" ? ws.stages : stagesOf(effectiveSeller)).filter((s) => showClosed || s.type === "OPEN");
  const sellerName = sellers.find((s) => s.id === effectiveSeller)?.name;

  return (
    <>
      <PageHeader
        title={role === "VENDEDOR" ? "Meu funil" : effectiveSeller === "all" ? "Funis de vendas" : `Funil de ${sellerName}`}
        description={
          <span className="num">
            {stats.open} negociações abertas · {formatBRL(stats.openValue)} em potencial · {stats.won} ganhas · {stats.lost} perdidas
          </span>
        }
        actions={
          <Button onClick={() => setNewLead(true)}>
            <Plus /> Nova oportunidade
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        {role !== "VENDEDOR" && (
          <Select value={seller} onChange={(e) => setSeller(e.target.value)} className="w-56" aria-label="Vendedor">
            <option value="all">Todos os vendedores</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}{!s.active ? " (inativo)" : ""}</option>
            ))}
          </Select>
        )}
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar por nome, empresa…" className="pl-9" aria-label="Filtrar oportunidades" />
        </div>
        <Select value={source} onChange={(e) => setSource(e.target.value)} className="w-44" aria-label="Origem">
          <option value="">Todas as origens</option>
          {ws.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-muted">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          Mostrar ganhas e perdidas
        </label>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-4 md:-mx-6 md:px-6">
        <div className="flex gap-4">
          {stages.map((stage) => {
            const items = leads.filter((l) => stage.stageIds.has(l.stageId));
            const total = items.reduce((a, l) => a + l.valueCents, 0);
            return (
              <section key={stage.key} aria-label={stage.name} className="flex w-72 shrink-0 flex-col rounded-2xl bg-surface-muted">
                <header className="px-3.5 pt-3.5 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: stage.color }} />
                    <h2 className="truncate text-[13px] font-bold">{stage.name}</h2>
                    <span className="num ml-auto rounded-full bg-surface px-2 text-xs font-semibold text-muted">{items.length}</span>
                  </div>
                  <p className="num mt-1 pl-[18px] text-xs text-muted">{formatBRL(total)}</p>
                </header>
                <div className="flex min-h-24 flex-col gap-2.5 px-2.5 pb-3">
                  {items.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border-strong px-3 py-6 text-center text-xs text-subtle">Nenhuma oportunidade</p>
                  ) : (
                    items.map((l) => (
                      <LeadCard key={l.id} lead={l} next={acts.find((a) => a.leadId === l.id)} showOwner={role !== "VENDEDOR" && effectiveSeller === "all"} />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-xs text-subtle">Arrastar cartões entre etapas será ativado na Etapa 8.</p>
      <NewLeadDialog open={newLead} onClose={() => setNewLead(false)} />
    </>
  );
}
