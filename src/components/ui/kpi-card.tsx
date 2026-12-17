import { cn } from "@/lib/cn";
import type { LucideIcon } from "lucide-react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "./card";

export function KpiCard({
  label,
  value,
  delta,
  deltaUnit = "%",
  goodWhenUp = true,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  /** Variação em relação ao período anterior equivalente (null = sem base de comparação). */
  delta?: number | null;
  deltaUnit?: string;
  /** Para "vendas perdidas", subir é ruim. */
  goodWhenUp?: boolean;
  hint?: string;
  icon: LucideIcon;
}) {
  const hasDelta = delta !== undefined && delta !== null;
  const up = (delta ?? 0) > 0;
  const flat = delta === 0;
  const good = flat ? null : up === goodWhenUp;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <Icon className="size-4" />
        </span>
      </div>
      <span className="num text-[26px] leading-none font-bold tracking-tight">{value}</span>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {hasDelta && (
          <span
            className={cn("num inline-flex items-center gap-1 font-semibold", good === null ? "text-muted" : good ? "text-success" : "text-danger")}
            title="Comparado ao período anterior de mesma duração"
          >
            {flat ? <Minus className="size-3.5" /> : up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            {up ? "+" : ""}
            {delta!.toLocaleString("pt-BR")}
            {deltaUnit}
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </Card>
  );
}
