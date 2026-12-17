import Image from "next/image";
import { cn } from "@/lib/cn";

/*
 * Marca oficial "O Cara do Tráfego".
 * Arquivos em public/brand/ (gerados a partir do PDF vetorial original):
 *   ocdt-simbolo.svg              → mascote + barras (sem letreiro)
 *   ocdt-logo-vertical.svg        → logo completo para fundo claro
 *   ocdt-logo-vertical-negativo.svg → logo completo para fundo escuro
 */

const SYMBOL_RATIO = 1023.6 / 1543.5; // largura / altura do símbolo
const VERTICAL_RATIO = 2217.2 / 2758.1;

export function LogoMark({ height = 40, className }: { height?: number; className?: string }) {
  return (
    <Image
      src="/brand/ocdt-simbolo.svg"
      alt=""
      aria-hidden
      width={Math.round(height * SYMBOL_RATIO)}
      height={height}
      className={cn("shrink-0", className)}
      priority
    />
  );
}

/** Logo horizontal para menu e cabeçalhos: símbolo + nome + selo CRM. */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-end gap-2.5", className)} aria-label="O Cara do Tráfego CRM" role="img">
      <LogoMark height={42} />
      <span className="flex flex-col pb-0.5 leading-none">
        <span className={cn("text-[12px] font-medium", inverted ? "text-sidebar-muted" : "text-subtle")}>O Cara do</span>
        <span className={cn("flex items-center gap-1.5 text-[19px] font-bold tracking-tight", inverted ? "text-sidebar-fg" : "text-foreground")}>
          Tráfego
          <span
            className={cn(
              "rounded px-1 py-0.5 text-[9px] font-bold tracking-[0.12em]",
              inverted ? "bg-sidebar-elevated text-sidebar-fg" : "bg-surface-muted text-muted",
            )}
          >
            CRM
          </span>
        </span>
      </span>
    </span>
  );
}

/** Logo completo (vertical), para login e telas de destaque. */
export function LogoVertical({ height = 160, inverted = false, className }: { height?: number; inverted?: boolean; className?: string }) {
  return (
    <Image
      src={inverted ? "/brand/ocdt-logo-vertical-negativo.svg" : "/brand/ocdt-logo-vertical.svg"}
      alt="O Cara do Tráfego"
      width={Math.round(height * VERTICAL_RATIO)}
      height={height}
      className={className}
      priority
    />
  );
}

/** Assinatura visual: as 4 barras do logo como faixa. */
export function BrandBars({ className }: { className?: string }) {
  return (
    <span className={cn("flex h-1 w-full", className)} aria-hidden>
      <span className="flex-1 bg-ocdt-red" />
      <span className="flex-1 bg-ocdt-green" />
      <span className="flex-1 bg-ocdt-yellow" />
      <span className="flex-1 bg-ocdt-blue" />
    </span>
  );
}
