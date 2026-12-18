"use client";

import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type DragEndEvent, type DragStartEvent, type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { GripVertical, Plus, Search } from "lucide-react";
import { useMemo, useOptimistic, useRef, useState } from "react";
import { NewLeadDialog } from "@/components/app/new-lead-dialog";
import { useApp } from "@/components/app/role-context";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBRL } from "@/lib/format";
import { openActivities, stageColumns, summarize } from "@/lib/metrics";
import { leadTitle, type ActivityItem, type LeadItem } from "@/lib/types";
import { LeadCard } from "./lead-card";
import { useMoveLead } from "./use-move-lead";

type Column = ReturnType<typeof stageColumns>[number];

/** Teclado: cada seta ←/→ pula exatamente uma etapa (em vez de andar alguns pixels). */
const columnJump: KeyboardCoordinateGetter = (event, { context: { collisionRect, droppableRects, droppableContainers } }) => {
  const dir = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  if (!dir || !collisionRect) return undefined;
  event.preventDefault();
  const rects = droppableContainers
    .getEnabled()
    .map((c) => droppableRects.get(c.id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .sort((a, b) => a.left - b.left);
  const cx = collisionRect.left + collisionRect.width / 2;
  const target = dir > 0 ? rects.find((r) => r.left > cx) : [...rects].reverse().find((r) => r.left + r.width < cx);
  if (!target) return undefined;
  return { x: target.left + (target.width - collisionRect.width) / 2, y: collisionRect.top };
};

export function PipelineBoard() {
  const { role, session: user, ws, sellers, stagesOf, stageById, userName } = useApp();
  const toast = useToast();
  const [seller, setSeller] = useState<string>("all");
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [showClosed, setShowClosed] = useState(true);
  const [newLead, setNewLead] = useState(false);
  const [dragging, setDragging] = useState<LeadItem | null>(null);
  const justDragged = useRef(false);
  const { move, dialog } = useMoveLead();

  // Movimento aparece na hora; o servidor confirma (ou desfaz, se recusar).
  const [allLeads, applyMove] = useOptimistic(ws.leads, (cur, m: { id: string; stageId: string }) =>
    cur.map((l) => (l.id === m.id ? { ...l, stageId: m.stageId, status: stageById(m.stageId)?.type ?? l.status } : l)),
  );

  const effectiveSeller = role === "VENDEDOR" ? user.id : seller;

  const leads = useMemo(() => {
    const term = q.trim().toLowerCase();
    return allLeads.filter(
      (l) =>
        (effectiveSeller === "all" || l.ownerId === effectiveSeller) &&
        (!source || l.sourceId === source) &&
        (!term || [l.fullName, l.company, l.email, l.whatsapp].filter(Boolean).join(" ").toLowerCase().includes(term)),
    );
  }, [allLeads, effectiveSeller, source, q]);

  const acts = openActivities(leads, ws.activities);
  const stats = summarize(leads);
  // Cada vendedor tem o próprio funil; na visão "todos", etapas de mesmo nome viram uma coluna.
  const columns = stageColumns(effectiveSeller === "all" ? ws.stages : stagesOf(effectiveSeller)).filter((s) => showClosed || s.type === "OPEN");
  const sellerName = sellers.find((s) => s.id === effectiveSeller)?.name;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnJump }),
  );

  const colOf = (key: string | number | undefined) => columns.find((c) => c.key === key);
  const leadOf = (id: string | number) => allLeads.find((l) => l.id === id);
  /** Etapa da coluna que pertence ao funil do dono do lead. */
  const targetStage = (col: Column, lead: LeadItem) => [...col.stageIds].find((id) => stageById(id)?.ownerId === lead.ownerId);

  const onDragStart = (e: DragStartEvent) => {
    setDragging(leadOf(e.active.id) ?? null);
    justDragged.current = true;
  };
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    setTimeout(() => (justDragged.current = false), 0);
    const lead = leadOf(e.active.id);
    const col = colOf(e.over?.id);
    if (!lead || !col || col.stageIds.has(lead.stageId)) return;
    const stageId = targetStage(col, lead);
    if (!stageId) {
      toast({ tone: "error", title: `O funil de ${userName(lead.ownerId)} não tem a etapa “${col.name}”.` });
      return;
    }
    move(lead, stageId, () => applyMove({ id: lead.id, stageId }));
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Movendo ${leadTitle(leadOf(active.id)!)}. Use as setas para escolher a etapa e Enter para soltar.`,
    onDragOver: ({ over }) => (over ? `Sobre a etapa ${colOf(over.id)?.name}.` : "Fora das etapas."),
    onDragEnd: ({ over }) => (over ? `Solto em ${colOf(over.id)?.name}.` : "Movimento cancelado."),
    onDragCancel: () => "Movimento cancelado.",
  };

  return (
    <>
      <PageHeader
        title={role === "VENDEDOR" ? "Meu funil" : effectiveSeller === "all" ? "Funis de vendas" : `Funil de ${sellerName}`}
        description={
          <span className="num">
            {stats.open} negociações abertas · {formatBRL(stats.openValue)} em potencial · {stats.won} ganhas · {stats.lost} perdidas
          </span>
        }
        actions={<Button onClick={() => setNewLead(true)}><Plus /> Nova oportunidade</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        {role !== "VENDEDOR" && (
          <Select value={seller} onChange={(e) => setSeller(e.target.value)} className="w-56" aria-label="Vendedor">
            <option value="all">Todos os vendedores</option>
            {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}{!s.active ? " (inativo)" : ""}</option>)}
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

      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
        accessibility={{ announcements, screenReaderInstructions: { draggable: "Para mover, pressione espaço ou Enter, use as setas para a esquerda e para a direita e confirme com Enter. Esc cancela." } }}
      >
        <div
          className="-mx-4 overflow-x-auto px-4 pb-4 md:-mx-6 md:px-6"
          onClickCapture={(e) => {
            // Evita abrir a ficha ao terminar de arrastar.
            if (justDragged.current) { e.preventDefault(); e.stopPropagation(); }
          }}
        >
          <div className="flex gap-4">
            {columns.map((col) => (
              <BoardColumn
                key={col.key}
                col={col}
                items={leads.filter((l) => col.stageIds.has(l.stageId))}
                acts={acts}
                showOwner={role !== "VENDEDOR" && effectiveSeller === "all"}
                accepts={!!dragging && !col.stageIds.has(dragging.stageId)}
              />
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div className="w-72 rotate-2 cursor-grabbing opacity-95">
              <LeadCard lead={dragging} next={acts.find((a) => a.leadId === dragging.id)} showOwner={false} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <p className="mt-2 text-xs text-subtle">Arraste os cartões entre as etapas (no celular, toque e segure). Pelo teclado: Tab até a alça de mover (⋮⋮) do cartão, espaço, setas ←/→ e Enter.</p>
      {dialog}
      <NewLeadDialog open={newLead} onClose={() => setNewLead(false)} />
    </>
  );
}

function BoardColumn({ col, items, acts, showOwner, accepts }: { col: Column; items: LeadItem[]; acts: ActivityItem[]; showOwner: boolean; accepts: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  const total = items.reduce((a, l) => a + l.valueCents, 0);
  return (
    <section
      ref={setNodeRef}
      aria-label={col.name}
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-2xl bg-surface-muted transition-colors",
        accepts && "ring-1 ring-border-strong ring-dashed",
        isOver && accepts && "bg-brand-soft ring-2 ring-brand",
      )}
    >
      <header className="px-3.5 pt-3.5 pb-2">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: col.color }} />
          <h2 className="truncate text-[13px] font-bold">{col.name}</h2>
          <span className="num ml-auto rounded-full bg-surface px-2 text-xs font-semibold text-muted">{items.length}</span>
        </div>
        <p className="num mt-1 pl-[18px] text-xs text-muted">{formatBRL(total)}</p>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2.5 px-2.5 pb-3">
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-strong px-3 py-6 text-center text-xs text-subtle">Nenhuma oportunidade</p>
        ) : (
          items.map((l) => <DraggableCard key={l.id} lead={l} next={acts.find((a) => a.leadId === l.id)} showOwner={showOwner} />)
        )}
      </div>
    </section>
  );
}

function DraggableCard({ lead, next, showOwner }: { lead: LeadItem; next?: ActivityItem; showOwner: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: lead.id });
  // Mouse/toque: arrasta pelo cartão inteiro. Teclado e leitor de tela: alça "Mover" própria
  // (o cartão em si é um link para a ficha; um botão não pode conter um link).
  const { onKeyDown, ...pointer } = (listeners ?? {}) as Record<string, (e: never) => void>;
  const title = leadTitle(lead);
  return (
    <div ref={setNodeRef} {...pointer} className={cn("relative touch-manipulation rounded-xl", isDragging && "opacity-40")}>
      <LeadCard lead={lead} next={next} showOwner={showOwner} />
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        onKeyDown={onKeyDown}
        aria-roledescription="alça para mover"
        aria-label={`Mover ${title}`}
        title="Mover (espaço para pegar, setas para escolher a etapa, espaço para soltar)"
        className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 cursor-grab items-center justify-center rounded-md text-subtle outline-none hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand"
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
    </div>
  );
}
