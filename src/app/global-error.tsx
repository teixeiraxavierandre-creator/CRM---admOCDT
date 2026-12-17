"use client";

import "./globals.css";

/** Último recurso: erro no layout raiz. Sem detalhes técnicos na tela. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 font-sans">
        <title>Erro · OCDT CRM</title>
        <main className="max-w-md text-center" role="alert">
          <h1 className="text-2xl font-bold">Algo deu errado</h1>
          <p className="mt-2 text-sm text-muted">O sistema encontrou um erro inesperado. Seus dados estão salvos. Tente de novo em instantes.</p>
          {digest && <p className="mt-3 text-xs text-muted">Código: {digest}</p>}
          <button onClick={() => retry()} className="mt-6 h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white">Tentar de novo</button>
        </main>
      </body>
    </html>
  );
}
