"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowLeft, ArrowRightLeft, Building2, CalendarPlus, Check, Mail, MapPin,
  MessageCircle, Pencil, Phone, StickyNote, Trash2, Trophy, XCircle,
} from "lucide-react";
import { useActionState, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { ActivityIcon, ACTIVITY_META } from "@/components/activities/activity-icon";
import { useApp } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBRL, formatDate, formatDateTime, formatDue, formatRelative } from "@/lib/format";
import { leadTitle, type ActivityType, type LeadDetailData, type TimelineType } from "@/lib/types";
import type { FormState } from "@/server/auth/actions";
import { addNoteAction, createActivityAction, deleteLeadAction, toggleActivityAction } from "@/server/leads/actions";
import { can } from "@/server/permissions/policy";
import { useMoveLead } from "@/components/pipeline/use-move-lead";
import { LeadForm } from "./lead-form";
import { TransferDialog } from "./transfer-dialog";
import { StageBadge } from "./stage-badge";
import { submitKeepingValues } from "@/lib/submit-keeping-values";

const digits = (s: string | null) => (s ?? "").replace(/\D/g, "");

export function LeadDetail({ detail }: { detail: LeadDetailData }) {
  const { role, session, ws, stagesOf, stageById } = useApp();
  const toast = useToast();
  const router = useRouter();
  const [tab, setTab] = useState<"historico" | "atividades" | "notas">("historico");
  const [modal, setModal] = useState<null | "edit" | "delete" | "activity" | "reopen" | "transfer">(null);
  const { move, pending: moving, dialog: moveDialog } = useMoveLead();
  const { lead, activities, notes, timeline, ownerName } = detail;

  const stage = stageById(lead.stageId);
  const openStages = stagesOf(lead.ownerId).filter((s) => s.type === "OPEN");
  const currentIdx = openStages.findIndex((s) => s.id === lead.stageId);
  const openActs = activities.filter((a) => !a.doneAt);
  const ownerStages = stagesOf(lead.ownerId);
  const wonStage = ownerStages.find((s) => s.type === "WON");
  const lostStage = ownerStages.find((s) => s.type === "LOST");
  const actor = { id: session.id, role };
  const done = (message?: string) => {
    setModal(null);
    if (message) toast({ tone: "success", title: message });
  };

  return (
    <>
      <Link href="/leads" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> Leads
      </Link>

      <Card className="p-5 md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
              <Building2 className="size-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{leadTitle(lead)}</h1>
                <StageBadge stageId={lead.stageId} />
                {lead.isTestData && <Badge tone="warning">Teste</Badge>}
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {[lead.company ? lead.fullName : null, lead.segment, lead.city && `${lead.city}${lead.state ? `/${lead.state}` : ""}`].filter(Boolean).join(" · ") || "Sem dados complementares"}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="num text-lg font-bold">{formatBRL(lead.valueCents)}</span>
                <span className="flex items-center gap-2 text-muted"><Avatar name={ownerName} size={22} /> {ownerName}</span>
                <span className="text-muted">Última interação {formatRelative(lead.lastInteractionAt ?? lead.createdAt, ws.now)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {lead.whatsapp && (
              <a href={`https://wa.me/55${digits(lead.whatsapp)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary" })}>
                <MessageCircle className="text-success" /> WhatsApp
              </a>
            )}
            {lead.phone && <a href={`tel:+55${digits(lead.phone)}`} aria-label="Ligar" className={buttonVariants({ variant: "secondary", size: "icon" })}><Phone /></a>}
            {lead.email && <a href={`mailto:${lead.email}`} aria-label="Enviar e-mail" className={buttonVariants({ variant: "secondary", size: "icon" })}><Mail /></a>}
            <Button variant="secondary" onClick={() => setModal("edit")}><Pencil /> Editar</Button>
            {can(actor, "lead.transfer") && (
              <Button variant="secondary" onClick={() => setModal("transfer")}><ArrowRightLeft /> Transferir</Button>
            )}
            {can(actor, "lead.delete") && (
              <Button variant="ghost" size="icon" aria-label="Excluir lead" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => setModal("delete")}><Trash2 /></Button>
            )}
          </div>
        </div>

        {lead.status === "OPEN" ? (
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
            <ol className="grid min-w-0 grid-cols-2 gap-1 sm:flex sm:flex-1" aria-label="Etapas do funil">
              {openStages.map((s, i) => (
                <li key={s.id} className="min-w-0 sm:flex-1">
                  <button
                    onClick={() => move(lead, s.id)}
                    disabled={moving || i === currentIdx}
                    title={i === currentIdx ? `${s.name} (etapa atual)` : `Mover para ${s.name}`}
                    aria-current={i === currentIdx ? "step" : undefined}
                    className={cn(
                      "h-9 w-full truncate rounded-md px-2 text-xs font-semibold transition-colors disabled:cursor-default",
                      i < currentIdx && "bg-brand-soft text-brand-text",
                      i === currentIdx && "bg-brand text-brand-fg",
                      i > currentIdx && "bg-surface-muted text-muted hover:bg-border",
                    )}
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ol>
            <div className="flex gap-2">
              <Button variant="success" disabled={moving || !wonStage} onClick={() => wonStage && move(lead, wonStage.id)}><Trophy /> Ganho</Button>
              <Button variant="danger" disabled={moving || !lostStage} onClick={() => lostStage && move(lead, lostStage.id)}><XCircle /> Perdido</Button>
            </div>
          </div>
        ) : (
          <div className={cn("mt-6 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold", lead.status === "WON" ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
            {lead.status === "WON" ? <Trophy className="size-5" /> : <XCircle className="size-5" />}
            <span className="flex-1">
              {lead.status === "WON" ? "Venda concluída" : `Perdido · Motivo: ${lead.lossReason ?? "—"}`}
              {lead.closedAt && <span className="font-normal"> · {formatDate(lead.closedAt)}</span>}
              {lead.status === "LOST" && lead.lossNote && <span className="block text-[13px] font-normal">{lead.lossNote}</span>}
            </span>
            <Button variant="secondary" size="sm" onClick={() => setModal("reopen")}>Reabrir negociação</Button>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-6">
          <Card className="p-5">
            <h2 className="mb-4 font-bold">Dados do lead</h2>
            <dl className="grid gap-3.5 text-sm">
              <Info label="Nome completo">{lead.fullName}</Info>
              <Info label="Empresa">{lead.company}</Info>
              <Info label="WhatsApp">{lead.whatsapp}</Info>
              <Info label="Telefone">{lead.phone}</Info>
              <Info label="E-mail">{lead.email && <a href={`mailto:${lead.email}`} className="text-brand-text hover:underline">{lead.email}</a>}</Info>
              <Info label="Segmento">{lead.segment}</Info>
              <Info label="Localização">{lead.city && <span className="flex items-center gap-1"><MapPin className="size-3.5 text-subtle" />{lead.city}{lead.state && `/${lead.state}`}</span>}</Info>
              <Info label="Origem">{lead.source}</Info>
              <Info label="Serviço de interesse">{lead.service}</Info>
              <Info label="Valor potencial"><span className="num font-semibold">{formatBRL(lead.valueCents)}</span></Info>
              <Info label="Responsável">{ownerName}</Info>
              <Info label="Etapa atual">{stage?.name}</Info>
              <Info label="Cadastro">{formatDate(lead.createdAt)}</Info>
              <Info label="Última interação">{lead.lastInteractionAt && formatDateTime(lead.lastInteractionAt)}</Info>
            </dl>
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-bold">Observações</h2>
            <p className="text-sm whitespace-pre-line text-muted">{lead.notes || "Nenhuma observação registrada."}</p>
          </Card>
        </div>

        <Card className="min-w-0">
          <Tabs
            className="px-3"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "historico", label: "Histórico", count: timeline.length },
              { id: "atividades", label: "Atividades", count: activities.length },
              { id: "notas", label: "Anotações", count: notes.length },
            ]}
          />

          {tab !== "atividades" && <NoteForm leadId={lead.id} onActivity={() => setModal("activity")} />}

          {tab === "atividades" ? (
            <div>
              <div className="flex items-center justify-between border-b border-border p-4">
                <p className="text-sm text-muted">{openActs.length} em aberto · {activities.length - openActs.length} concluídas</p>
                <Button size="sm" onClick={() => setModal("activity")}><CalendarPlus /> Nova atividade</Button>
              </div>
              {activities.length === 0 ? (
                <EmptyState icon={CalendarPlus} title="Nenhuma atividade" description="Agende a próxima ação para não perder o timing deste lead." />
              ) : (
                <ul className="divide-y divide-border">
                  {activities.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                      <ActivityCheck id={a.id} done={!!a.doneAt} title={a.title} />
                      <ActivityIcon type={a.type} />
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-sm font-semibold", a.doneAt && "text-muted line-through")}>{a.title}</p>
                        <p className="truncate text-xs text-muted">{ACTIVITY_META[a.type].label} · {a.assigneeName}{a.description ? ` · ${a.description}` : ""}</p>
                      </div>
                      {a.doneAt ? (
                        <Badge tone="success"><Check className="size-3" /> Concluída</Badge>
                      ) : (
                        <DueLabel iso={a.dueAt} now={ws.now} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : tab === "notas" ? (
            notes.length ? (
              <ul className="divide-y divide-border">
                {notes.map((n) => (
                  <li key={n.id} className="px-5 py-4">
                    <p className="text-xs text-muted"><span className="font-semibold text-foreground">{n.authorName}</span> · {formatDateTime(n.createdAt)}</p>
                    <p className="mt-1.5 rounded-lg bg-warning-soft/60 p-3 text-sm whitespace-pre-line">{n.body}</p>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={StickyNote} title="Nenhuma anotação ainda." />
          ) : (
            <Timeline items={timeline} />
          )}
        </Card>
      </div>

      {moveDialog}
      <TransferDialog open={modal === "transfer"} onClose={() => setModal(null)} detail={detail} />
      <Modal open={modal === "reopen"} onClose={() => setModal(null)} title="Reabrir negociação" description="O lead volta para uma etapa em andamento do funil." size="sm">
        {modal === "reopen" && (
          <ReopenForm
            stages={openStages}
            pending={moving}
            onCancel={() => setModal(null)}
            onConfirm={(stageId) => { setModal(null); move(lead, stageId); }}
          />
        )}
      </Modal>
      <Modal open={modal === "edit"} onClose={() => setModal(null)} title="Editar lead" size="lg">
        {modal === "edit" && <LeadForm lead={lead} onCancel={() => setModal(null)} onSaved={(_, m) => done(m)} />}
      </Modal>
      <Modal open={modal === "activity"} onClose={() => setModal(null)} title="Agendar atividade" description={`A atividade fica com ${ownerName}, responsável pelo lead.`} size="sm">
        {modal === "activity" && <ActivityForm leadId={lead.id} now={ws.now} onDone={done} onCancel={() => setModal(null)} />}
      </Modal>
      <Modal
        open={modal === "delete"}
        onClose={() => setModal(null)}
        title="Excluir lead?"
        description="O lead sai de todas as telas, mas o registro e o histórico ficam guardados no banco para auditoria."
        size="sm"
      >
        {modal === "delete" && (
          <DeleteForm
            leadId={lead.id}
            name={leadTitle(lead)}
            onCancel={() => setModal(null)}
            onDone={(m) => {
              done(m);
              router.push("/leads");
            }}
          />
        )}
      </Modal>
    </>
  );
}

function ReopenForm({ stages, pending, onConfirm, onCancel }: { stages: { id: string; name: string }[]; pending: boolean; onConfirm: (id: string) => void; onCancel: () => void }) {
  const [stageId, setStageId] = useState(stages[stages.length - 1]?.id ?? "");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (stageId) onConfirm(stageId); }} className="flex flex-col gap-4">
      <Field label="Voltar para a etapa" htmlFor="reopen-stage" required>
        <Select id="reopen-stage" value={stageId} onChange={(e) => setStageId(e.target.value)}>
          {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      <div className="-mx-6 mt-2 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={pending || !stageId}>Reabrir</Button>
      </div>
    </form>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children || <span className="text-subtle">—</span>}</dd>
    </div>
  );
}

function DueLabel({ iso, now }: { iso: string; now: string }) {
  const due = formatDue(iso, now);
  return <span className={cn("text-xs font-semibold whitespace-nowrap", due.late ? "text-danger" : "text-muted")}>{due.label}</span>;
}

/** Concluir / reabrir atividade (grava na hora). */
export function ActivityCheck({ id, done, title }: { id: string; done: boolean; title: string }) {
  const [pending, start] = useTransition();
  const [shown, setShown] = useOptimistic(done);
  const toast = useToast();
  return (
    <input
      type="checkbox"
      checked={shown}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.checked;
        start(async () => {
          setShown(next);
          const r = await toggleActivityAction(id, next);
          toast(r.ok ? { tone: "success", title: r.message ?? "" } : { tone: "info", title: r.error ?? "Não foi possível salvar." });
        });
      }}
      aria-label={`${shown ? "Reabrir" : "Concluir"}: ${title}`}
      className="size-4 shrink-0 accent-[var(--success)]"
    />
  );
}

function FormError({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="mb-3 flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
    </p>
  );
}

function NoteForm({ leadId, onActivity }: { leadId: string; onActivity: () => void }) {
  const toast = useToast();
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await addNoteAction(prev, fd);
    if (r.ok) toast({ tone: "success", title: r.message ?? "" });
    return r;
  }, {});
  return (
    <form action={action} className="flex flex-col gap-2 border-b border-border p-4">
      <input type="hidden" name="leadId" value={leadId} />
      <FormError state={state} />
      <Textarea name="body" placeholder="Escreva uma anotação sobre este lead…" className="min-h-20" aria-label="Nova anotação" aria-invalid={!!state.fieldErrors?.body || undefined} />
      {state.fieldErrors?.body && <p className="text-xs font-medium text-danger">{state.fieldErrors.body}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" type="button" onClick={onActivity}><CalendarPlus /> Agendar atividade</Button>
        <Button size="sm" type="submit" disabled={pending}><StickyNote /> {pending ? "Salvando…" : "Salvar anotação"}</Button>
      </div>
    </form>
  );
}

export function ActivityForm({ leadId, leads, now, onDone, onCancel }: { leadId?: string; leads?: { id: string; label: string }[]; now: string; onDone: (m?: string) => void; onCancel: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await createActivityAction(prev, fd);
    if (r.ok) onDone(r.message);
    return r;
  }, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const tomorrow = new Date(new Date(now).getTime() + 86_400_000).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex flex-col gap-4" noValidate>
      {leadId ? (
        <input type="hidden" name="leadId" value={leadId} />
      ) : (
        <Field label="Lead" htmlFor="act-lead" required error={fe.leadId}>
          <Select id="act-lead" name="leadId" defaultValue={v?.leadId ?? ""}>
            <option value="" disabled>Selecione o lead…</option>
            {leads?.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </Select>
        </Field>
      )}
      <FormError state={state} />
      <Field label="Tipo" htmlFor="act-type" error={fe.type}>
        <Select id="act-type" name="type" defaultValue={v?.type || "LIGACAO"}>
          {(Object.keys(ACTIVITY_META) as ActivityType[]).map((t) => <option key={t} value={t}>{ACTIVITY_META[t].label}</option>)}
        </Select>
      </Field>
      <Field label="Título" htmlFor="act-title" required error={fe.title}>
        <Input id="act-title" name="title" defaultValue={v?.title} placeholder="Ex.: Retornar sobre a proposta" aria-invalid={!!fe.title || undefined} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data" htmlFor="act-date" required error={fe.date}>
          <Input id="act-date" name="date" type="date" defaultValue={v?.date || tomorrow} />
        </Field>
        <Field label="Hora" htmlFor="act-time">
          <Input id="act-time" name="time" type="time" defaultValue={v?.time || "10:00"} />
        </Field>
      </div>
      <Field label="Detalhes (opcional)" htmlFor="act-desc">
        <Textarea id="act-desc" name="description" defaultValue={v?.description} className="min-h-16" />
      </Field>
      <div className="-mx-6 mt-2 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Agendar"}</Button>
      </div>
    </form>
  );
}

function DeleteForm({ leadId, name, onDone, onCancel }: { leadId: string; name: string; onDone: (m?: string) => void; onCancel: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await deleteLeadAction(prev, fd);
    if (r.ok) onDone(r.message);
    return r;
  }, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={leadId} />
      <FormError state={state} />
      <p className="text-sm">Você está excluindo <strong>{name}</strong>. Somente o administrador pode fazer isso.</p>
      <div className="-mx-6 mt-6 -mb-5 flex justify-end gap-2 border-t border-border bg-background/60 px-6 py-4">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="danger" disabled={pending}>{pending ? "Excluindo…" : "Excluir lead"}</Button>
      </div>
    </form>
  );
}

const EVENT_STYLE: Record<TimelineType, { label: string; dot: string }> = {
  CRIADO: { label: "Criação", dot: "bg-ocdt-blue" },
  EDITADO: { label: "Edição", dot: "bg-subtle" },
  ETAPA: { label: "Etapa", dot: "bg-[#8e5bd0]" },
  NOTA: { label: "Anotação", dot: "bg-ocdt-yellow" },
  ATIVIDADE_CRIADA: { label: "Atividade", dot: "bg-[#1e9fa8]" },
  ATIVIDADE_CONCLUIDA: { label: "Atividade concluída", dot: "bg-ocdt-green" },
  TRANSFERENCIA: { label: "Transferência", dot: "bg-foreground" },
  GANHO: { label: "Ganho", dot: "bg-ocdt-green" },
  PERDIDO: { label: "Perdido", dot: "bg-ocdt-red" },
  REABERTO: { label: "Reaberto", dot: "bg-ocdt-blue" },
  EXCLUIDO: { label: "Exclusão", dot: "bg-ocdt-red" },
};

function Timeline({ items }: { items: LeadDetailData["timeline"] }) {
  if (!items.length) return <EmptyState icon={StickyNote} title="Sem histórico." />;
  return (
    <ol className="relative px-5 py-5">
      <span className="absolute top-7 bottom-7 left-[27px] w-px bg-border" aria-hidden />
      {items.map((ev) => {
        const st = EVENT_STYLE[ev.type];
        return (
          <li key={ev.id} className="relative flex gap-4 pb-6 last:pb-0">
            <span className={cn("relative mt-1.5 size-[15px] shrink-0 rounded-full ring-4 ring-surface", st.dot)} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span className="font-semibold text-foreground">{st.label}</span>
                <span>·</span>
                <span>{ev.actorName}</span>
                <span>·</span>
                <time dateTime={ev.createdAt}>{formatDateTime(ev.createdAt)}</time>
              </div>
              <p className={cn("mt-1 text-sm whitespace-pre-line", ev.type === "NOTA" && "rounded-lg bg-warning-soft/60 p-3")}>{ev.message}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
