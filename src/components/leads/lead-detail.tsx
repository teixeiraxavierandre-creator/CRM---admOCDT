"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  CalendarPlus,
  Check,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  SearchX,
  StickyNote,
  Trash2,
  Trophy,
  XCircle,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { ActivityIcon, ACTIVITY_META } from "@/components/activities/activity-icon";
import { useDemoSession } from "@/components/app/role-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useComingSoon } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import {
  ACTIVITIES,
  DEMO_TODAY,
  LOSS_REASONS,
  STAGES,
  TIMELINE,
  leadById,
  sellersVisibleTo,
  stageById,
  userById,
  visibleLeads,
  type ActivityType,
  type TimelineType,
} from "@/lib/demo/data";
import { formatBRL, formatDate, formatDateTime, formatDue, formatRelative } from "@/lib/format";
import { StageBadge } from "./stage-badge";

const digits = (s: string) => s.replace(/\D/g, "");

export function LeadDetail({ leadId }: { leadId: string }) {
  const { role, user } = useDemoSession();
  const soon = useComingSoon();
  const [tab, setTab] = useState<"historico" | "atividades" | "notas">("historico");
  const [modal, setModal] = useState<null | "lost" | "transfer" | "delete" | "activity">(null);

  const lead = leadById(leadId)!;
  // Prévia do escopo de acesso: na Etapa 6 isto é verificado no servidor e responde 404.
  const allowed = visibleLeads(role, user.id).some((l) => l.id === leadId);
  if (!allowed) {
    return (
      <Card>
        <EmptyState
          icon={SearchX}
          title="Lead não encontrado"
          description="Este lead não existe ou não está disponível para o seu perfil."
          action={<Link href="/leads" className="text-sm font-semibold text-brand-text hover:underline">Voltar para leads</Link>}
        />
      </Card>
    );
  }

  const stage = stageById(lead.stageId)!;
  const owner = userById(lead.ownerId)!;
  const activities = ACTIVITIES.filter((a) => a.leadId === lead.id).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const openActs = activities.filter((a) => !a.doneAt);
  const events = TIMELINE.filter((t) => t.leadId === lead.id);
  const timeline = (events.length
    ? events
    : [{ id: "auto", leadId: lead.id, type: "CRIADO" as TimelineType, text: `Lead criado (origem: ${lead.source})`, actorId: lead.ownerId, at: lead.createdAt }]
  ).toSorted((a, b) => b.at.localeCompare(a.at));
  const notes = timeline.filter((t) => t.type === "NOTA");
  const openStages = STAGES.filter((s) => s.type === "OPEN");
  const currentIdx = openStages.findIndex((s) => s.id === lead.stageId);
  const canManage = role !== "VENDEDOR";

  return (
    <>
      <Link href="/leads" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> Leads
      </Link>

      {/* Cabeçalho */}
      <Card className="p-5 md:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
              <Building2 className="size-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{lead.company}</h1>
                <StageBadge stageId={lead.stageId} />
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {lead.fullName} · {lead.segment} · {lead.city}/{lead.state}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="num text-lg font-bold">{formatBRL(lead.valueCents)}</span>
                <span className="flex items-center gap-2 text-muted">
                  <Avatar name={owner.name} size={22} /> {owner.name}
                </span>
                <span className="text-muted">Última interação {formatRelative(lead.lastInteractionAt, DEMO_TODAY)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href={`https://wa.me/55${digits(lead.whatsapp)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary" })}>
              <MessageCircle className="text-success" /> WhatsApp
            </a>
            <a href={`tel:+55${digits(lead.phone)}`} aria-label="Ligar" className={buttonVariants({ variant: "secondary", size: "icon" })}>
              <Phone />
            </a>
            <a href={`mailto:${lead.email}`} aria-label="Enviar e-mail" className={buttonVariants({ variant: "secondary", size: "icon" })}>
              <Mail />
            </a>
            <Button variant="secondary" size="icon" aria-label="Editar lead" onClick={() => soon("Etapa 7", "A edição do lead")}><Pencil /></Button>
            {canManage && (
              <Button variant="secondary" onClick={() => setModal("transfer")}><ArrowRightLeft /> Transferir</Button>
            )}
            {role === "ADMIN" && (
              <Button variant="ghost" size="icon" aria-label="Excluir lead" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => setModal("delete")}><Trash2 /></Button>
            )}
          </div>
        </div>

        {/* Progresso nas etapas */}
        {lead.status === "OPEN" ? (
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
            <ol className="flex flex-1 gap-1" aria-label="Etapas do funil">
              {openStages.map((s, i) => (
                <li key={s.id} className="flex-1">
                  <button
                    onClick={() => soon("Etapa 8", "A mudança de etapa")}
                    title={s.name}
                    aria-current={i === currentIdx ? "step" : undefined}
                    className={cn(
                      "h-9 w-full truncate rounded-md px-2 text-xs font-semibold transition-colors",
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
              <Button variant="success" onClick={() => soon("Etapa 8", "Marcar como ganho")}><Trophy /> Ganho</Button>
              <Button variant="danger" onClick={() => setModal("lost")}><XCircle /> Perdido</Button>
            </div>
          </div>
        ) : (
          <div className={cn("mt-6 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold", lead.status === "WON" ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
            {lead.status === "WON" ? <Trophy className="size-5" /> : <XCircle className="size-5" />}
            {lead.status === "WON" ? "Venda concluída" : `Perdido · Motivo: ${lead.lossReason}`}
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Dados do lead */}
        <div className="flex flex-col gap-6">
          <Card className="p-5">
            <h2 className="mb-4 font-bold">Dados do lead</h2>
            <dl className="grid gap-3.5 text-sm">
              <Info label="Nome completo">{lead.fullName}</Info>
              <Info label="Empresa">{lead.company}</Info>
              <Info label="WhatsApp">{lead.whatsapp}</Info>
              <Info label="Telefone">{lead.phone}</Info>
              <Info label="E-mail"><a href={`mailto:${lead.email}`} className="text-brand-text hover:underline">{lead.email}</a></Info>
              <Info label="Segmento">{lead.segment}</Info>
              <Info label="Localização"><span className="flex items-center gap-1"><MapPin className="size-3.5 text-subtle" />{lead.city}/{lead.state}</span></Info>
              <Info label="Origem">{lead.source}</Info>
              <Info label="Serviço de interesse">{lead.service}</Info>
              <Info label="Valor potencial"><span className="num font-semibold">{formatBRL(lead.valueCents)}</span></Info>
              <Info label="Responsável">{owner.name}</Info>
              <Info label="Etapa atual">{stage.name}</Info>
              <Info label="Cadastro">{formatDate(lead.createdAt)}</Info>
              <Info label="Última interação">{formatDateTime(lead.lastInteractionAt)}</Info>
            </dl>
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-bold">Observações</h2>
            <p className="text-sm text-muted">{lead.notes ?? "Nenhuma observação registrada."}</p>
          </Card>
        </div>

        {/* Linha do tempo e atividades */}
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

          {tab !== "atividades" && (
            <form
              className="flex flex-col gap-2 border-b border-border p-4"
              onSubmit={(e) => {
                e.preventDefault();
                soon("Etapa 7", "O registro de anotações");
              }}
            >
              <Textarea placeholder="Escreva uma anotação sobre este lead…" className="min-h-20" aria-label="Nova anotação" />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setModal("activity")}><CalendarPlus /> Agendar atividade</Button>
                <Button size="sm" type="submit"><StickyNote /> Salvar anotação</Button>
              </div>
            </form>
          )}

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
                  {activities.map((a) => {
                    const due = formatDue(a.dueAt, DEMO_TODAY);
                    return (
                      <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                        <ActivityIcon type={a.type} />
                        <div className="min-w-0 flex-1">
                          <p className={cn("truncate text-sm font-semibold", a.doneAt && "text-muted line-through")}>{a.title}</p>
                          <p className="text-xs text-muted">{ACTIVITY_META[a.type].label} · {userById(a.assigneeId)!.name}</p>
                        </div>
                        {a.doneAt ? (
                          <Badge tone="success"><Check className="size-3" /> Concluída</Badge>
                        ) : (
                          <span className={cn("text-xs font-semibold", due.late ? "text-danger" : "text-muted")}>{due.label}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <Timeline items={tab === "notas" ? notes : timeline} empty={tab === "notas" ? "Nenhuma anotação ainda." : "Sem histórico."} />
          )}
        </Card>
      </div>

      <LostModal open={modal === "lost"} onClose={() => setModal(null)} onConfirm={() => { setModal(null); soon("Etapa 8", "Marcar como perdido"); }} />
      <TransferModal open={modal === "transfer"} onClose={() => setModal(null)} currentOwner={lead.ownerId} onConfirm={() => { setModal(null); soon("Etapa 9", "A transferência de leads"); }} />
      <ActivityModal open={modal === "activity"} onClose={() => setModal(null)} onConfirm={() => { setModal(null); soon("Etapa 7", "O agendamento de atividades"); }} />
      <Modal
        open={modal === "delete"}
        onClose={() => setModal(null)}
        title="Excluir lead?"
        description="Somente o administrador pode excluir. O lead sai das telas, mas o registro e o histórico ficam guardados para auditoria."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button>
            <Button variant="danger" onClick={() => { setModal(null); soon("Etapa 7", "A exclusão de leads"); }}>Excluir lead</Button>
          </>
        }
      >
        <p className="text-sm">
          Você está excluindo <strong>{lead.company}</strong> ({lead.fullName}).
        </p>
      </Modal>
    </>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

const EVENT_STYLE: Record<TimelineType, { label: string; dot: string }> = {
  CRIADO: { label: "Criação", dot: "bg-ocdt-blue" },
  ETAPA: { label: "Etapa", dot: "bg-[#8e5bd0]" },
  NOTA: { label: "Anotação", dot: "bg-ocdt-yellow" },
  ATIVIDADE: { label: "Atividade", dot: "bg-[#1e9fa8]" },
  TRANSFERENCIA: { label: "Transferência", dot: "bg-foreground" },
  GANHO: { label: "Ganho", dot: "bg-ocdt-green" },
  PERDIDO: { label: "Perdido", dot: "bg-ocdt-red" },
  EDITADO: { label: "Edição", dot: "bg-subtle" },
};

function Timeline({ items, empty }: { items: typeof TIMELINE; empty: string }) {
  if (!items.length) return <EmptyState icon={StickyNote} title={empty} />;
  return (
    <ol className="relative px-5 py-5">
      <span className="absolute top-7 bottom-7 left-[27px] w-px bg-border" aria-hidden />
      {items.map((ev) => {
        const st = EVENT_STYLE[ev.type];
        const actor = userById(ev.actorId)!;
        return (
          <li key={ev.id} className="relative flex gap-4 pb-6 last:pb-0">
            <span className={cn("relative mt-1.5 size-[15px] shrink-0 rounded-full ring-4 ring-surface", st.dot)} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span className="font-semibold text-foreground">{st.label}</span>
                <span>·</span>
                <span>{actor.name}</span>
                <span>·</span>
                <time dateTime={ev.at}>{formatDateTime(ev.at)}</time>
              </div>
              <p className={cn("mt-1 text-sm", ev.type === "NOTA" && "rounded-lg bg-warning-soft/60 p-3")}>{ev.text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function LostModal({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Marcar como perdido"
      description="O motivo é obrigatório e alimenta os relatórios de perda."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="danger" onClick={onConfirm}>Confirmar perda</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Motivo da perda" htmlFor="lost-reason" required>
          <Select id="lost-reason" defaultValue={LOSS_REASONS[0]}>
            {LOSS_REASONS.map((r) => <option key={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="Comentário (opcional)" htmlFor="lost-note">
          <Textarea id="lost-note" placeholder="O que aconteceu?" />
        </Field>
      </div>
    </Modal>
  );
}

function TransferModal({ open, onClose, onConfirm, currentOwner }: { open: boolean; onClose: () => void; onConfirm: () => void; currentOwner: string }) {
  const { role, user } = useDemoSession();
  const targets = sellersVisibleTo(role, user.id).filter((s) => s.id !== currentOwner && s.active);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transferir lead"
      description="O lead inteiro vai para o novo vendedor, com todo o histórico, anotações e atividades. O vendedor atual perde o acesso na hora."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={onConfirm}><ArrowRightLeft /> Transferir</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Vendedor atual" htmlFor="tr-from">
          <Input id="tr-from" value={userById(currentOwner)!.name} disabled readOnly />
        </Field>
        <Field label="Novo vendedor" htmlFor="tr-to" required>
          <Select id="tr-to" defaultValue={targets[0]?.id}>
            {targets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label="Etapa no funil do novo vendedor" htmlFor="tr-stage" hint="Sugerida pela etapa de mesmo nome. Confirme antes de transferir.">
          <Select id="tr-stage" defaultValue="s6">
            {STAGES.filter((s) => s.type === "OPEN").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Atividades em aberto" htmlFor="tr-acts">
          <Select id="tr-acts" defaultValue="reassign">
            <option value="reassign">Reatribuir ao novo vendedor</option>
            <option value="keep">Manter com o responsável atual</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Motivo da transferência" htmlFor="tr-reason">
            <Textarea id="tr-reason" placeholder="Ex.: atendimento regional, redistribuição de carteira…" className="min-h-16" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function ActivityModal({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agendar atividade"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={onConfirm}>Agendar</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tipo" htmlFor="act-type">
          <Select id="act-type" defaultValue="LIGACAO">
            {(Object.keys(ACTIVITY_META) as ActivityType[]).map((t) => <option key={t} value={t}>{ACTIVITY_META[t].label}</option>)}
          </Select>
        </Field>
        <Field label="Título" htmlFor="act-title" required>
          <Input id="act-title" placeholder="Ex.: Retornar sobre a proposta" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data" htmlFor="act-date" required>
            <Input id="act-date" type="date" defaultValue="2026-12-18" />
          </Field>
          <Field label="Hora" htmlFor="act-time">
            <Input id="act-time" type="time" defaultValue="10:00" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
