"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowRightLeft, ArrowUp, ChevronLeft, ChevronRight, Plus, Search, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { NewLeadDialog } from "@/components/app/new-lead-dialog";
import { can } from "@/server/permissions/policy";
import { BulkTransferDialog } from "./transfer-dialog";
import { useApp } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { lastTouch } from "@/lib/metrics";
import { leadTitle, type LeadItem, type LeadStatus } from "@/lib/types";
import { formatBRL, formatDate, formatRelative } from "@/lib/format";
import { StageBadge } from "./stage-badge";

type SortKey = "title" | "valueCents" | "lastInteractionAt" | "createdAt";

const sortValue = (l: LeadItem, k: SortKey): string | number =>
  k === "title" ? leadTitle(l) : k === "valueCents" ? l.valueCents : k === "lastInteractionAt" ? lastTouch(l) : l.createdAt;
const PAGE_SIZE = 10;

export function LeadsTable() {
  const params = useSearchParams();
  const router = useRouter();
  const { role, session, ws, sellers, userName } = useApp();
  const canTransfer = can({ id: session.id, role }, "lead.transfer");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState(false);

  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState<"ALL" | LeadStatus>("ALL");
  const [source, setSource] = useState("");
  const [owner, setOwner] = useState(params.get("owner") ?? "");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "lastInteractionAt", dir: -1 });
  const [page, setPage] = useState(1);
  const [newLead, setNewLead] = useState(false);

  const base = ws.leads;
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return base
      .filter(
        (l) =>
          (status === "ALL" || l.status === status) &&
          (!source || l.sourceId === source) &&
          (!owner || l.ownerId === owner) &&
          (!term || [l.fullName, l.company, l.email, l.whatsapp, l.phone, l.city].filter(Boolean).join(" ").toLowerCase().includes(term)),
      )
      .sort((a, b) => {
        const av = sortValue(a, sort.key);
        const bv = sortValue(b, sort.key);
        return (typeof av === "number" ? av - (bv as number) : String(av).localeCompare(String(bv), "pt-BR")) * sort.dir;
      });
  }, [base, q, status, source, owner, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const count = (s: LeadStatus) => base.filter((l) => l.status === s).length;

  const th = (key: SortKey, label: string, right = false) => (
    <th className={`px-4 py-3 ${right ? "text-right" : ""}`} aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1 }))}
        className={`inline-flex items-center gap-1 hover:text-foreground ${right ? "flex-row-reverse" : ""}`}
      >
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
      </button>
    </th>
  );

  const reset = () => setPage(1);

  return (
    <>
      <PageHeader
        title={role === "VENDEDOR" ? "Meus leads" : "Leads"}
        description={`${base.length} leads ${role === "ADMIN" ? "na empresa" : role === "GESTOR" ? "da sua equipe" : "sob sua responsabilidade"}`}
        actions={<Button onClick={() => setNewLead(true)}><Plus /> Novo lead</Button>}
      />

      <Card>
        <Tabs
          className="px-3"
          value={status}
          onChange={(s) => { setStatus(s); reset(); }}
          tabs={[
            { id: "ALL", label: "Todos", count: base.length },
            { id: "OPEN", label: "Em andamento", count: count("OPEN") },
            { id: "WON", label: "Ganhos", count: count("WON") },
            { id: "LOST", label: "Perdidos", count: count("LOST") },
          ]}
        />
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                reset();
                router.replace(e.target.value ? `/leads?q=${encodeURIComponent(e.target.value)}` : "/leads", { scroll: false });
              }}
              placeholder="Nome, empresa, e-mail, telefone, cidade…"
              className="pl-9"
              aria-label="Buscar leads"
            />
          </div>
          <Select value={source} onChange={(e) => { setSource(e.target.value); reset(); }} className="w-44" aria-label="Origem">
            <option value="">Todas as origens</option>
            {ws.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          {role !== "VENDEDOR" && (
            <Select value={owner} onChange={(e) => { setOwner(e.target.value); reset(); }} className="w-52" aria-label="Responsável">
              <option value="">Todos os responsáveis</option>
              {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          )}
          <span className="num ml-auto text-sm text-muted">{filtered.length} resultado{filtered.length === 1 ? "" : "s"}</span>
          {canTransfer && selected.size > 0 && (
            <div className="flex w-full items-center gap-3 rounded-lg bg-brand-soft px-3 py-2 text-sm">
              <span className="num font-semibold text-brand-text">{selected.size} selecionado{selected.size === 1 ? "" : "s"}</span>
              <Button size="sm" onClick={() => setBulk(true)}><ArrowRightLeft /> Transferir</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar seleção</Button>
            </div>
          )}
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={SearchX} title="Nenhum lead encontrado" description="Ajuste a busca ou os filtros para ver outros resultados." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                  {canTransfer && (
                    <th className="w-10 pl-4">
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--brand)]"
                        aria-label="Selecionar os leads desta página"
                        checked={rows.length > 0 && rows.every((r) => selected.has(r.id))}
                        onChange={(e) => setSelected((cur) => {
                          const n = new Set(cur);
                          for (const r of rows) if (e.target.checked) n.add(r.id); else n.delete(r.id);
                          return n;
                        })}
                      />
                    </th>
                  )}
                  {th("title", "Lead")}
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-4 py-3">Origem</th>
                  {role !== "VENDEDOR" && <th className="px-4 py-3">Responsável</th>}
                  {th("valueCents", "Valor", true)}
                  {th("lastInteractionAt", "Última interação")}
                  {th("createdAt", "Cadastro")}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((l) => (
                  <tr key={l.id} className="cursor-pointer hover:bg-surface-muted/60" onClick={() => router.push(`/leads/${l.id}`)}>
                    {canTransfer && (
                      <td className="pl-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--brand)]"
                          aria-label={`Selecionar ${leadTitle(l)}`}
                          checked={selected.has(l.id)}
                          onChange={(e) => setSelected((cur) => {
                            const n = new Set(cur);
                            if (e.target.checked) n.add(l.id); else n.delete(l.id);
                            return n;
                          })}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <Link href={`/leads/${l.id}`} className="font-semibold hover:text-brand-text" onClick={(e) => e.stopPropagation()}>
                        {leadTitle(l)}
                      </Link>
                      <p className="text-xs text-muted">
                        {[l.company ? l.fullName : null, l.city && `${l.city}${l.state ? `/${l.state}` : ""}`].filter(Boolean).join(" · ") || "—"}
                        {l.isTestData && <span className="ml-1.5 rounded bg-warning-soft px-1 text-[10px] font-semibold text-warning">TESTE</span>}
                      </p>
                    </td>
                    <td className="px-4 py-3"><StageBadge stageId={l.stageId} /></td>
                    <td className="px-4 py-3 text-muted">{l.source ?? "—"}</td>
                    {role !== "VENDEDOR" && (
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2"><Avatar name={userName(l.ownerId)} size={24} />{userName(l.ownerId)}</span>
                      </td>
                    )}
                    <td className="num px-4 py-3 text-right font-semibold">{formatBRL(l.valueCents)}</td>
                    <td className="px-4 py-3 text-muted">{formatRelative(lastTouch(l), ws.now)}</td>
                    <td className="num px-4 py-3 text-muted">{formatDate(l.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted">
          <span className="num">Página {current} de {pages}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
              <ChevronLeft /> Anterior
            </Button>
            <Button variant="secondary" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>
              Próxima <ChevronRight />
            </Button>
          </div>
        </div>
      </Card>
      <NewLeadDialog open={newLead} onClose={() => setNewLead(false)} />
      {canTransfer && <BulkTransferDialog open={bulk} onClose={() => setBulk(false)} leadIds={[...selected].filter((id) => base.some((l) => l.id === id))} onDone={() => setSelected(new Set())} />}
    </>
  );
}
