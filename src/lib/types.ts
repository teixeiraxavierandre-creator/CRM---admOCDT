/*
 * Tipos dos dados que o servidor entrega às telas (sem nada sensível: nunca senha, token ou hash).
 * Tudo aqui já vem filtrado pelo escopo do usuário (ver src/server/data/access.ts).
 */
export type Role = "ADMIN" | "GESTOR" | "VENDEDOR";
export type LeadStatus = "OPEN" | "WON" | "LOST";
export type StageType = "OPEN" | "WON" | "LOST";
export type ActivityType = "LIGACAO" | "WHATSAPP" | "EMAIL" | "REUNIAO" | "TAREFA";
export type TimelineType =
  | "CRIADO" | "EDITADO" | "ETAPA" | "NOTA" | "ATIVIDADE_CRIADA" | "ATIVIDADE_CONCLUIDA"
  | "TRANSFERENCIA" | "GANHO" | "PERDIDO" | "REABERTO" | "EXCLUIDO";

export type Option = { id: string; name: string };

export type UserItem = {
  id: string; name: string; email: string; role: Role; jobTitle: string | null;
  managerId: string | null; active: boolean; lastLoginAt: string | null;
};

export type StageItem = { id: string; name: string; color: string; type: StageType; order: number; ownerId: string };

export type LeadItem = {
  id: string; fullName: string; company: string | null;
  phone: string | null; whatsapp: string | null; email: string | null;
  segment: string | null; city: string | null; state: string | null;
  sourceId: string | null; source: string | null; serviceId: string | null; service: string | null;
  valueCents: number; ownerId: string; stageId: string; status: LeadStatus;
  lossReason: string | null; lossNote: string | null; notes: string | null; isTestData: boolean;
  createdAt: string; lastInteractionAt: string | null; closedAt: string | null;
};

export type ActivityItem = {
  id: string; leadId: string; type: ActivityType; title: string; description: string | null;
  dueAt: string; doneAt: string | null; assigneeId: string;
};

/** Tudo o que as telas precisam, montado no servidor a cada requisição, já no escopo do usuário. */
export type Workspace = {
  now: string;
  users: UserItem[];
  stages: StageItem[];
  leads: LeadItem[];
  activities: ActivityItem[];
  sources: Option[];
  services: Option[];
  lossReasons: Option[];
  segments: string[];
};

export type TimelineItem = { id: string; type: TimelineType; message: string; actorName: string; createdAt: string };
export type NoteItem = { id: string; body: string; authorName: string; createdAt: string };

export type LeadDetailData = {
  lead: LeadItem;
  ownerName: string;
  activities: (ActivityItem & { assigneeName: string })[];
  notes: NoteItem[];
  timeline: TimelineItem[];
};

/** Nome de exibição do lead: empresa, ou a pessoa quando não houver empresa. */
export const leadTitle = (l: Pick<LeadItem, "company" | "fullName">) => l.company || l.fullName;

/** Paleta das etapas do funil (cores da marca + apoio). */
export const STAGE_COLORS = ["#7b8288", "#3e8cd2", "#1e9fa8", "#8e5bd0", "#ebb516", "#e5833a", "#d6589c", "#2f78bd", "#5c9e3b", "#a0743c"] as const;
