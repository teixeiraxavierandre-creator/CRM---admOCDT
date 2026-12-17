import { cn } from "@/lib/cn";

/** Símbolo provisório da OCDT: funil com seta de crescimento. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="32" height="32" rx="9" fill="var(--brand)" />
      <path
        d="M7.5 9.5h17l-6.6 7.4v5.4l-3.8 2.2v-7.6z"
        fill="none"
        stroke="var(--brand-fg)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 6.2l3.8-.3-.3 3.8M23 6.2l-4.2 4.2"
        fill="none"
        stroke="var(--brand-fg)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="leading-none">
        <span
          className={cn(
            "block text-[15px] font-extrabold tracking-tight",
            inverted ? "text-sidebar-fg" : "text-foreground",
          )}
        >
          OCDT
        </span>
        <span
          className={cn(
            "block text-[10px] font-semibold uppercase tracking-[0.18em]",
            inverted ? "text-sidebar-muted" : "text-muted",
          )}
        >
          CRM
        </span>
      </span>
    </span>
  );
}
