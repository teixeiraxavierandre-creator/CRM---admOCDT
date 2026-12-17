import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandBars, LogoVertical } from "@/components/brand/logo";
import { getCurrentSession } from "@/server/auth/current";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

/** Quem já está logado não precisa ver o login. */
async function AlreadyLoggedIn() {
  if (await getCurrentSession()) redirect("/dashboard");
  return null;
}

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(480px,560px)]">
      <Suspense>
        <AlreadyLoggedIn />
      </Suspense>
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 lg:flex">
        <BrandBars className="absolute inset-x-0 top-0 h-1.5" />
        <LogoVertical inverted height={190} />
        <div className="max-w-md">
          <p className="text-3xl leading-tight font-bold text-sidebar-fg">Cada lead no lugar certo. Cada venda com dono.</p>
          <p className="mt-3 text-sidebar-muted">CRM da O Cara do Tráfego: funis individuais, equipe sob controle e histórico completo de cada negociação.</p>
        </div>
        <p className="text-xs text-sidebar-muted">© 2026 O Cara do Tráfego · Uso interno</p>
      </aside>

      <main className="flex items-center justify-center bg-surface px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:hidden">
            <LogoVertical height={140} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Entrar no CRM</h1>
          <p className="mt-1 text-sm text-muted">Use o e-mail e a senha fornecidos pelo administrador.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
