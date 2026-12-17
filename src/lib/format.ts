const TZ = "America/Sao_Paulo";

export function formatBRL(cents: number, opts: { compact?: boolean } = {}) {
  const value = cents / 100;
  if (opts.compact && Math.abs(value) >= 1000) {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
  }
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export function formatPercent(ratio: number) {
  return `${(ratio * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function formatDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(iso: string | Date) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(iso: string | Date) {
  return new Date(iso).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

function dayKey(d: Date) {
  return d.toLocaleDateString("en-CA", { timeZone: TZ }); // AAAA-MM-DD no fuso de Brasília
}

/** Diferença em dias de calendário (fuso de Brasília). Negativo = passado. */
export function dayDiff(iso: string | Date, nowIso: string) {
  const a = new Date(dayKey(new Date(iso)));
  const b = new Date(dayKey(new Date(nowIso)));
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

/** "Hoje, 14:00" · "Amanhã, 10:00" · "Atrasada 2 dias" · "19/12" */
export function formatDue(iso: string | Date, nowIso: string) {
  const diff = dayDiff(iso, nowIso);
  if (diff < 0) return { label: `Atrasada ${-diff} ${diff === -1 ? "dia" : "dias"}`, late: true };
  if (diff === 0) return { label: `Hoje, ${formatTime(iso)}`, late: new Date(iso) < new Date(nowIso) };
  if (diff === 1) return { label: `Amanhã, ${formatTime(iso)}`, late: false };
  return {
    label: new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" }),
    late: false,
  };
}

export function formatRelative(iso: string | Date, nowIso: string) {
  const diff = dayDiff(iso, nowIso);
  if (diff === 0) return "hoje";
  if (diff === -1) return "ontem";
  if (diff < 0) return `há ${-diff} dias`;
  return `em ${diff} dias`;
}
