"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Erro inesperado dentro do sistema. A mensagem técnica nunca é exibida (pode conter dados internos);
 * o código permite localizar o erro no log do servidor.
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center" role="alert">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-bold">Algo deu errado</h1>
      <p className="mt-2 text-sm text-muted">
        Não foi possível carregar esta tela. Seus dados estão salvos. Tente de novo; se continuar, informe o código abaixo ao administrador.
      </p>
      {digest && <p className="num mt-3 text-xs text-muted">Código: {digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={() => retry()}>Tentar de novo</Button>
        <a href="/dashboard" className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold text-brand-text hover:underline">Ir para o painel</a>
      </div>
    </Card>
  );
}
