import { cn } from "@/lib/cn";
import type { LucideIcon } from "lucide-react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "./card";

export function KpiCard({
  label,
  value,
  delta,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  /** Variação percentual em relação ao período anterior. */
  delta?: number;
  hint?: string;
  icon: LucideIcon;
}) {
  const up = (delta ?? 0) >= 0;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <Icon className="size-4" />
        </span>
      </div>
      <span className="num text-[28px] leading-none font-bold tracking-tight">{value}</span>
      <div className="flex items-center gap-2 text-xs">
        {delta !== undefined && (
          <span className={cn("num inline-flex items-center gap-1 font-semibold", up ? "text-success" : "text-danger")}>
            {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            {up ? "+" : ""}
            {delta.toLocaleString("pt-BR")}%
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </Card>
  );
}
