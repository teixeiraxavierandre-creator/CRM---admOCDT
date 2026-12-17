/*
 * ⚠️ DADOS DE TESTE — usados SOMENTE pelo seed (prisma/seed.ts).
 * Nenhuma pessoa, empresa ou valor aqui é real. Tudo é gravado com isTestData = true
 * e e-mails @teste.ocdt. As telas não importam este arquivo: leem apenas o banco.
 */

export type Role = "ADMIN" | "GESTOR" | "VENDEDOR";
export type LeadStatus = "OPEN" | "WON" | "LOST";
export type StageType = "OPEN" | "WON" | "LOST";

export type DemoUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  jobTitle: string;
  managerId?: string;
  active: boolean;
  lastLoginAt: string;
};

export type DemoStage = { id: string; name: string; color: string; type: StageType; order: number };

export type DemoLead = {
  id: string;
  fullName: string;
  company: string;
  phone: string;
  whatsapp: string;
  email: string;
  segment: string;
  city: string;
  state: string;
  source: string;
  service: string;
  valueCents: number;
  ownerId: string;
  stageId: string;
  status: LeadStatus;
  lossReason?: string;
  createdAt: string;
  lastInteractionAt: string;
  notes?: string;
};

export type ActivityType = "LIGACAO" | "WHATSAPP" | "EMAIL" | "REUNIAO" | "TAREFA";

export type DemoActivity = {
  id: string;
  leadId: string;
  type: ActivityType;
  title: string;
  dueAt: string;
  doneAt?: string;
  assigneeId: string;
};

export type TimelineType =
  | "CRIADO"
  | "ETAPA"
  | "NOTA"
  | "ATIVIDADE"
  | "TRANSFERENCIA"
  | "GANHO"
  | "PERDIDO"
  | "EDITADO";

export type DemoTimelineEvent = {
  id: string;
  leadId: string;
  type: TimelineType;
  text: string;
  actorId: string;
  at: string;
};

export type DemoTransfer = {
  id: string;
  leadId: string;
  fromUserId: string;
  toUserId: string;
  byUserId: string;
  reason: string;
  at: string;
};

export type DemoAudit = {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  detail: string;
  at: string;
};

/** "Hoje" fixo dos dados de teste, para as datas relativas ficarem estáveis. */
export const DEMO_TODAY = "2026-12-17T12:00:00-03:00";

export const USERS: DemoUser[] = [
  { id: "u-admin", name: "Marcos Lima", email: "marcos@teste.ocdt", role: "ADMIN", jobTitle: "CEO", active: true, lastLoginAt: "2026-12-17T08:12:00-03:00" },
  { id: "u-gestor", name: "Juliana Prado", email: "juliana@teste.ocdt", role: "GESTOR", jobTitle: "Gestora comercial", active: true, lastLoginAt: "2026-12-17T08:40:00-03:00" },
  { id: "u-ana", name: "Ana Souza", email: "ana@teste.ocdt", role: "VENDEDOR", jobTitle: "Executiva de vendas", managerId: "u-gestor", active: true, lastLoginAt: "2026-12-17T09:02:00-03:00" },
  { id: "u-bruno", name: "Bruno Costa", email: "bruno@teste.ocdt", role: "VENDEDOR", jobTitle: "Executivo de vendas", managerId: "u-gestor", active: true, lastLoginAt: "2026-12-16T17:55:00-03:00" },
  { id: "u-camila", name: "Camila Rocha", email: "camila@teste.ocdt", role: "VENDEDOR", jobTitle: "SDR", managerId: "u-gestor", active: true, lastLoginAt: "2026-12-17T07:48:00-03:00" },
  { id: "u-diego", name: "Diego Alves", email: "diego@teste.ocdt", role: "VENDEDOR", jobTitle: "Executivo de vendas", managerId: "u-gestor", active: false, lastLoginAt: "2026-11-02T10:10:00-03:00" },
];

/** Etapas padrão (cada vendedor poderá personalizar as suas a partir da Etapa 8). */
export const STAGES: DemoStage[] = [
  { id: "s1", name: "Novo lead", color: "#7b8288", type: "OPEN", order: 1 },
  { id: "s2", name: "Tentativa de contato", color: "#3e8cd2", type: "OPEN", order: 2 },
  { id: "s3", name: "Contato realizado", color: "#1e9fa8", type: "OPEN", order: 3 },
  { id: "s4", name: "Reunião agendada", color: "#8e5bd0", type: "OPEN", order: 4 },
  { id: "s5", name: "Proposta enviada", color: "#ebb516", type: "OPEN", order: 5 },
  { id: "s6", name: "Em negociação", color: "#e5833a", type: "OPEN", order: 6 },
  { id: "s7", name: "Venda concluída", color: "#30b365", type: "WON", order: 7 },
  { id: "s8", name: "Perdido", color: "#dd4c43", type: "LOST", order: 8 },
];

export const SOURCES = ["Meta Ads", "Google Ads", "Indicação", "Orgânico", "WhatsApp", "Evento", "Site"];
export const SERVICES = ["Gestão de tráfego", "Imersão em Tráfego Pago", "Mentoria", "Consultoria", "Landing page"];
export const SEGMENTS = ["Restaurantes", "Imobiliário", "Moda", "Eventos", "Educação", "Saúde", "Varejo", "Serviços"];
export const LOSS_REASONS = [
  "Preço",
  "Sem resposta",
  "Escolheu concorrente",
  "Sem orçamento",
  "Sem fit com o serviço",
  "Adiou a decisão",
  "Outro",
];

type LeadSeed = [
  id: string,
  fullName: string,
  company: string,
  segment: string,
  city: string,
  state: string,
  source: string,
  service: string,
  value: number,
  ownerId: string,
  stageId: string,
  createdAt: string,
  lastInteractionAt: string,
  lossReason?: string,
];

const LEAD_SEEDS: LeadSeed[] = [
  ["l01", "Marina Couto", "Bistrô Alecrim", "Restaurantes", "São Paulo", "SP", "Meta Ads", "Gestão de tráfego", 4500, "u-ana", "s2", "2026-12-15", "2026-12-16"],
  ["l02", "Diego Paiva", "Paiva Imóveis", "Imobiliário", "Campinas", "SP", "Google Ads", "Gestão de tráfego", 12000, "u-ana", "s6", "2026-11-28", "2026-12-12"],
  ["l03", "Luana Reis", "Studio Reis Moda", "Moda", "Belo Horizonte", "MG", "Indicação", "Consultoria", 7800, "u-ana", "s4", "2026-12-08", "2026-12-16"],
  ["l04", "Paulo Henrique", "Fest Kids Locações", "Eventos", "Curitiba", "PR", "Orgânico", "Landing page", 3200, "u-ana", "s5", "2026-12-02", "2026-12-15"],
  ["l05", "Renata Oliveira", "Clínica Sorriso Pleno", "Saúde", "Rio de Janeiro", "RJ", "Meta Ads", "Gestão de tráfego", 6000, "u-ana", "s7", "2026-11-10", "2026-12-05"],
  ["l06", "Thiago Martins", "Martins Perfumaria", "Varejo", "Goiânia", "GO", "WhatsApp", "Mentoria", 2500, "u-ana", "s8", "2026-11-05", "2026-11-25", "Preço"],
  ["l07", "Fernanda Lopes", "Cantina da Nona", "Restaurantes", "Santos", "SP", "Meta Ads", "Gestão de tráfego", 3800, "u-bruno", "s1", "2026-12-16", "2026-12-16"],
  ["l08", "Rafael Duarte", "Duarte Construtora", "Imobiliário", "Florianópolis", "SC", "Google Ads", "Gestão de tráfego", 18000, "u-bruno", "s5", "2026-11-20", "2026-12-14"],
  ["l09", "Patrícia Gomes", "Escola Aprender+", "Educação", "Salvador", "BA", "Evento", "Imersão em Tráfego Pago", 5400, "u-bruno", "s3", "2026-12-10", "2026-12-15"],
  ["l10", "Gustavo Ramos", "GR Brindes", "Varejo", "Porto Alegre", "RS", "Site", "Landing page", 2900, "u-bruno", "s7", "2026-10-30", "2026-11-28"],
  ["l11", "Aline Freitas", "Aline Freitas Eventos", "Eventos", "Recife", "PE", "Indicação", "Consultoria", 4200, "u-bruno", "s8", "2026-11-12", "2026-12-01", "Sem resposta"],
  ["l12", "Lucas Barbosa", "Game Point", "Varejo", "São Paulo", "SP", "Meta Ads", "Gestão de tráfego", 5100, "u-bruno", "s2", "2026-12-13", "2026-12-13"],
  ["l13", "Beatriz Nunes", "Beatriz Nunes Arquitetura", "Serviços", "Brasília", "DF", "Orgânico", "Mentoria", 3600, "u-camila", "s1", "2026-12-17", "2026-12-17"],
  ["l14", "Eduardo Pires", "Pires Lançamentos", "Imobiliário", "Ribeirão Preto", "SP", "Google Ads", "Gestão de tráfego", 22000, "u-camila", "s4", "2026-12-01", "2026-12-16"],
  ["l15", "Carolina Mendes", "Moda Carol", "Moda", "Fortaleza", "CE", "WhatsApp", "Imersão em Tráfego Pago", 1997, "u-camila", "s7", "2026-11-18", "2026-12-03"],
  ["l16", "Vinícius Teixeira", "Burger do Vini", "Restaurantes", "Belo Horizonte", "MG", "Meta Ads", "Gestão de tráfego", 3500, "u-camila", "s3", "2026-12-09", "2026-12-11"],
  ["l17", "Mariana Castro", "Castro Segurança", "Serviços", "São Paulo", "SP", "Indicação", "Consultoria", 9500, "u-camila", "s6", "2026-11-25", "2026-12-15"],
  ["l18", "Felipe Araújo", "Araújo Pneus", "Varejo", "Londrina", "PR", "Site", "Gestão de tráfego", 2800, "u-camila", "s8", "2026-11-08", "2026-11-30", "Escolheu concorrente"],
];

function phoneFor(i: number) {
  const n = String(90000000 + i * 1234567).slice(-8);
  return `(11) 9${n.slice(0, 4)}-${n.slice(4)}`;
}

export const LEADS: DemoLead[] = LEAD_SEEDS.map((s, i) => {
  const [id, fullName, company, segment, city, state, source, service, value, ownerId, stageId, createdAt, last, lossReason] = s;
  const stage = STAGES.find((st) => st.id === stageId)!;
  const slug = fullName.split(" ")[0].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return {
    id,
    fullName,
    company,
    phone: phoneFor(i + 1),
    whatsapp: phoneFor(i + 1),
    email: `${slug}@exemplo-teste.com`,
    segment,
    city,
    state,
    source,
    service,
    valueCents: value * 100,
    ownerId,
    stageId,
    status: stage.type,
    lossReason,
    createdAt: `${createdAt}T10:00:00-03:00`,
    lastInteractionAt: `${last}T15:30:00-03:00`,
    notes: i % 3 === 0 ? "Pediu proposta com foco em geração de leads pelo WhatsApp. Decide junto com o sócio." : undefined,
  };
});

export const ACTIVITIES: DemoActivity[] = [
  { id: "a01", leadId: "l01", type: "WHATSAPP", title: "Enviar apresentação da OCDT", dueAt: "2026-12-17T14:00:00-03:00", assigneeId: "u-ana" },
  { id: "a02", leadId: "l02", type: "LIGACAO", title: "Retornar sobre ajuste no valor da proposta", dueAt: "2026-12-15T10:00:00-03:00", assigneeId: "u-ana" },
  { id: "a03", leadId: "l03", type: "REUNIAO", title: "Reunião de diagnóstico (Google Meet)", dueAt: "2026-12-18T10:00:00-03:00", assigneeId: "u-ana" },
  { id: "a04", leadId: "l04", type: "EMAIL", title: "Follow-up da proposta", dueAt: "2026-12-19T09:00:00-03:00", assigneeId: "u-ana" },
  { id: "a05", leadId: "l05", type: "TAREFA", title: "Solicitar acessos do Gerenciador de Anúncios", dueAt: "2026-12-10T09:00:00-03:00", doneAt: "2026-12-10T11:20:00-03:00", assigneeId: "u-ana" },
  { id: "a06", leadId: "l07", type: "LIGACAO", title: "Primeiro contato", dueAt: "2026-12-17T16:00:00-03:00", assigneeId: "u-bruno" },
  { id: "a07", leadId: "l08", type: "REUNIAO", title: "Apresentar proposta para diretoria", dueAt: "2026-12-16T15:00:00-03:00", assigneeId: "u-bruno" },
  { id: "a08", leadId: "l09", type: "WHATSAPP", title: "Confirmar interesse na Imersão", dueAt: "2026-12-18T11:00:00-03:00", assigneeId: "u-bruno" },
  { id: "a09", leadId: "l12", type: "LIGACAO", title: "Segunda tentativa de contato", dueAt: "2026-12-14T10:00:00-03:00", assigneeId: "u-bruno" },
  { id: "a10", leadId: "l13", type: "WHATSAPP", title: "Boas-vindas e qualificação", dueAt: "2026-12-17T13:00:00-03:00", assigneeId: "u-camila" },
  { id: "a11", leadId: "l14", type: "REUNIAO", title: "Reunião de alinhamento do lançamento", dueAt: "2026-12-18T14:30:00-03:00", assigneeId: "u-camila" },
  { id: "a12", leadId: "l16", type: "LIGACAO", title: "Agendar reunião", dueAt: "2026-12-13T09:30:00-03:00", assigneeId: "u-camila" },
  { id: "a13", leadId: "l17", type: "EMAIL", title: "Enviar contrato para assinatura", dueAt: "2026-12-20T10:00:00-03:00", assigneeId: "u-camila" },
];

export const TIMELINE: DemoTimelineEvent[] = [
  { id: "t01", leadId: "l02", type: "CRIADO", text: "Lead criado a partir do formulário do Google Ads", actorId: "u-bruno", at: "2026-11-28T10:00:00-03:00" },
  { id: "t02", leadId: "l02", type: "TRANSFERENCIA", text: "Transferido de Bruno Costa para Ana Souza por Juliana Prado (motivo: atendimento regional)", actorId: "u-gestor", at: "2026-11-29T09:15:00-03:00" },
  { id: "t03", leadId: "l02", type: "ETAPA", text: "Etapa alterada: Novo lead → Contato realizado", actorId: "u-ana", at: "2026-12-01T14:20:00-03:00" },
  { id: "t04", leadId: "l02", type: "NOTA", text: "Cliente tem 3 lançamentos previstos para 2027 e quer começar pelo de Campinas.", actorId: "u-ana", at: "2026-12-01T14:25:00-03:00" },
  { id: "t05", leadId: "l02", type: "ETAPA", text: "Etapa alterada: Reunião agendada → Proposta enviada", actorId: "u-ana", at: "2026-12-05T18:00:00-03:00" },
  { id: "t06", leadId: "l02", type: "ATIVIDADE", text: "Ligação concluída: apresentou objeção de preço", actorId: "u-ana", at: "2026-12-09T11:00:00-03:00" },
  { id: "t07", leadId: "l02", type: "ETAPA", text: "Etapa alterada: Proposta enviada → Em negociação", actorId: "u-ana", at: "2026-12-12T16:40:00-03:00" },
];

export const TRANSFERS: DemoTransfer[] = [
  { id: "tr1", leadId: "l02", fromUserId: "u-bruno", toUserId: "u-ana", byUserId: "u-gestor", reason: "Atendimento regional", at: "2026-11-29T09:15:00-03:00" },
  { id: "tr2", leadId: "l17", fromUserId: "u-diego", toUserId: "u-camila", byUserId: "u-gestor", reason: "Vendedor desligado", at: "2026-11-26T10:05:00-03:00" },
  { id: "tr3", leadId: "l08", fromUserId: "u-camila", toUserId: "u-bruno", byUserId: "u-admin", reason: "Conta estratégica", at: "2026-11-21T15:30:00-03:00" },
];

export const AUDIT: DemoAudit[] = [
  { id: "au01", actorId: "u-ana", action: "lead.stage_changed", entity: "Lead · Paiva Imóveis", detail: "Proposta enviada → Em negociação", at: "2026-12-12T16:40:00-03:00" },
  { id: "au02", actorId: "u-camila", action: "lead.created", entity: "Lead · Beatriz Nunes Arquitetura", detail: "Origem: Orgânico", at: "2026-12-17T09:10:00-03:00" },
  { id: "au03", actorId: "u-gestor", action: "lead.transferred", entity: "Lead · Paiva Imóveis", detail: "Bruno Costa → Ana Souza", at: "2026-11-29T09:15:00-03:00" },
  { id: "au04", actorId: "u-admin", action: "user.deactivated", entity: "Usuário · Diego Alves", detail: "Conta desativada", at: "2026-11-26T10:00:00-03:00" },
  { id: "au05", actorId: "u-admin", action: "lead.deleted", entity: "Lead · Teste duplicado", detail: "Exclusão lógica", at: "2026-12-02T08:30:00-03:00" },
  { id: "au06", actorId: "u-bruno", action: "lead.updated", entity: "Lead · Duarte Construtora", detail: "Valor: R$ 15.000 → R$ 18.000", at: "2026-12-14T11:22:00-03:00" },
  { id: "au07", actorId: "u-admin", action: "user.created", entity: "Usuário · Camila Rocha", detail: "Perfil: Vendedor", at: "2026-10-01T09:00:00-03:00" },
  { id: "au08", actorId: "u-ana", action: "auth.login", entity: "Sessão", detail: "Login realizado", at: "2026-12-17T09:02:00-03:00" },
];

export const userById = (id: string) => USERS.find((u) => u.id === id);
export const stageById = (id: string) => STAGES.find((s) => s.id === id);
export const leadById = (id: string) => LEADS.find((l) => l.id === id);

/** Usuário que o modo demonstração usa para cada perfil. */
export const DEMO_USER_BY_ROLE: Record<Role, string> = {
  ADMIN: "u-admin",
  GESTOR: "u-gestor",
  VENDEDOR: "u-ana",
};

/**
 * Simulação do escopo de acesso (na Etapa 6 isto passa a existir no servidor/banco).
 * ADMIN vê tudo · GESTOR vê leads dos vendedores sob sua gestão · VENDEDOR só os próprios.
 */
export function visibleLeads(role: Role, userId: string): DemoLead[] {
  if (role === "ADMIN") return LEADS;
  if (role === "GESTOR") {
    const team = new Set(USERS.filter((u) => u.managerId === userId).map((u) => u.id));
    return LEADS.filter((l) => team.has(l.ownerId));
  }
  return LEADS.filter((l) => l.ownerId === userId);
}

export function sellersVisibleTo(role: Role, userId: string): DemoUser[] {
  const sellers = USERS.filter((u) => u.role === "VENDEDOR");
  if (role === "ADMIN") return sellers;
  if (role === "GESTOR") return sellers.filter((u) => u.managerId === userId);
  return sellers.filter((u) => u.id === userId);
}
