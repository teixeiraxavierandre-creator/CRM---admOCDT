"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Toast = { id: number; title: string; description?: string; tone: "info" | "success" | "error" };
const ToastContext = createContext<(t: Omit<Toast, "id">) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all, { ...t, id }]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), 5000);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(380px,calc(100%-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === "error" ? "alert" : undefined} className="pointer-events-auto flex gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-raised)]">
            {t.tone === "success" ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
            ) : t.tone === "error" ? (
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" />
            ) : (
              <Info className="mt-0.5 size-5 shrink-0 text-info" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description && <p className={cn("mt-0.5 text-[13px] text-muted")}>{t.description}</p>}
            </div>
            <button aria-label="Fechar aviso" onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))} className="self-start text-subtle hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Aviso padrão para ações que só passam a gravar dados nas próximas etapas. */
export function useComingSoon() {
  const toast = useToast();
  return (stage: string, what = "Esta ação") =>
    toast({
      tone: "info",
      title: `${what}: disponível a partir da ${stage}`,
      description: "A interface já está pronta. Nesta etapa os dados ainda não são gravados.",
    });
}
