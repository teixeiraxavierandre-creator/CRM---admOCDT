/**
 * Configurações iniciais do CRM (dados reais de configuração, não de teste).
 * Usadas pelo seed e, a partir da Etapa 5, na criação de cada novo vendedor.
 */

export type DefaultStage = { name: string; color: string; type: "OPEN" | "WON" | "LOST" };

/** Funil padrão copiado para cada vendedor. As etapas WON e LOST são obrigatórias. */
export const DEFAULT_STAGES: DefaultStage[] = [
  { name: "Novo lead", color: "#7b8288", type: "OPEN" },
  { name: "Tentativa de contato", color: "#3e8cd2", type: "OPEN" },
  { name: "Contato realizado", color: "#1e9fa8", type: "OPEN" },
  { name: "Reunião agendada", color: "#8e5bd0", type: "OPEN" },
  { name: "Proposta enviada", color: "#ebb516", type: "OPEN" },
  { name: "Em negociação", color: "#e5833a", type: "OPEN" },
  { name: "Venda concluída", color: "#30b365", type: "WON" },
  { name: "Perdido", color: "#dd4c43", type: "LOST" },
];

export const DEFAULT_LOSS_REASONS = [
  "Preço",
  "Sem resposta",
  "Escolheu concorrente",
  "Sem orçamento",
  "Sem fit com o serviço",
  "Adiou a decisão",
  "Outro",
];

/** Sugestões iniciais; o Admin pode editar (Etapa 7). */
export const DEFAULT_SOURCES = ["Meta Ads", "Google Ads", "Indicação", "Orgânico", "WhatsApp", "Evento", "Site"];
export const DEFAULT_SERVICES = ["Gestão de tráfego", "Imersão em Tráfego Pago", "Mentoria", "Consultoria", "Landing page"];

/**
 * Senha das contas de TESTE (todas com e-mail @teste.ocdt). Documentada em docs/ETAPA-05-LOGIN.md.
 * Contas reais nunca usam esta senha: o administrador real é criado com npm run user:create-admin.
 */
export const TEST_PASSWORD = "TesteOCDT2026";

/** Segmentos sugeridos no cadastro do lead (o campo aceita qualquer texto). */
export const DEFAULT_SEGMENTS = ["Restaurantes", "Imobiliário", "Moda", "Eventos", "Educação", "Saúde", "Varejo", "Serviços", "Segurança", "Brindes", "Games", "Perfumaria"];
