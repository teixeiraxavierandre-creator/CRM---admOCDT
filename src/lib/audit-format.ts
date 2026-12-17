/*
 * Exibição do "antes → depois" dos registros de auditoria (Etapa 11). Funções puras.
 */
import { formatBRL } from "./format";

export const DIFF_FIELD_LABEL: Record<string, string> = {
  fullName: "Nome", company: "Empresa", whatsapp: "WhatsApp", phone: "Telefone", email: "E-mail", segment: "Segmento",
  city: "Cidade", state: "UF", sourceId: "Origem", serviceId: "Serviço", valueCents: "Valor", notes: "Observações",
  name: "Nome", role: "Perfil", jobTitle: "Cargo", managerId: "Gestor",
  etapa: "Etapa", etapas: "Etapas do funil", status: "Situação", dono: "Responsável", tarefas: "Tarefas transferidas",
};

const ENUM_LABEL: Record<string, string> = {
  ADMIN: "Administrador", GESTOR: "Gestor", VENDEDOR: "Vendedor",
  OPEN: "Em andamento", WON: "Venda concluída", LOST: "Perdido",
};

export type DiffRow = { field: string; before: string | null; after: string };

/** Converte um valor gravado em texto legível. `names` resolve IDs (gestor, origem, serviço). */
export function formatDiffValue(key: string, v: unknown, names: Record<string, string> = {}): string {
  if (v === null || v === undefined || v === "") return "(vazio)";
  if (Array.isArray(v)) return v.map((x) => formatDiffValue(key, x, names)).join(" · ");
  if (key === "valueCents" && typeof v === "number") return formatBRL(v);
  if (typeof v === "string" && key.endsWith("Id")) return names[v] ?? "(registro removido)";
  if (typeof v === "string" && ENUM_LABEL[v] && (key === "role" || key === "status")) return ENUM_LABEL[v];
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Linhas da tabela "campo / antes / depois". Aceita { campo: { de, para } } ou { campo: valor }. */
export function diffRows(diff: unknown, names: Record<string, string> = {}): DiffRow[] {
  if (!diff || typeof diff !== "object" || Array.isArray(diff)) return [];
  return Object.entries(diff as Record<string, unknown>).map(([k, v]) => {
    const field = DIFF_FIELD_LABEL[k] ?? k;
    if (v && typeof v === "object" && !Array.isArray(v) && "para" in v) {
      const c = v as { de?: unknown; para: unknown };
      return { field, before: formatDiffValue(k, c.de, names), after: formatDiffValue(k, c.para, names) };
    }
    return { field, before: null, after: formatDiffValue(k, v, names) };
  });
}

/** IDs citados em campos "...Id" do diff (para buscar os nomes de uma vez). */
export function diffIds(diff: unknown): string[] {
  if (!diff || typeof diff !== "object") return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(diff as Record<string, unknown>)) {
    if (!k.endsWith("Id")) continue;
    const vals = v && typeof v === "object" && "para" in v ? [(v as { de?: unknown }).de, (v as { para: unknown }).para] : [v];
    for (const x of vals) if (typeof x === "string" && x) out.push(x);
  }
  return out;
}

/** Proteção contra "injeção de fórmula" ao abrir o CSV no Excel/Planilhas. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Navegador e sistema resumidos a partir do user-agent. */
export function shortUserAgent(ua: string | null | undefined): string {
  if (!ua) return "—";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
  return browser || os ? [browser, os].filter(Boolean).join(" · ") : ua.slice(0, 60);
}
