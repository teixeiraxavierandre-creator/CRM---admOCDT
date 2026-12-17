import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { Suspense } from "react";
import { BrandBars, LogoVertical } from "@/components/brand/logo";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { requireUser } from "@/server/auth/current";
import { logoutAction } from "@/server/auth/actions";

export const metadata: Metadata = { title: "Definir nova senha" };

async function Content() {
  const user = await requireUser({ allowPasswordChange: true });
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Olá, {user.name.split(" ")[0]}</h1>
      <p className="mt-1 mb-6 text-sm text-muted">
        {user.mustChangePassword
          ? "Sua senha é provisória. Defina uma senha pessoal para continuar. Só você vai saber essa senha."
          : "Escolha uma nova senha para a sua conta."}
      </p>
      <ChangePasswordForm forced />
      <form action={logoutAction} className="mt-4 text-center">
        <button className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-foreground"><LogOut className="size-4" /> Sair</button>
      </form>
    </>
  );
}

export default function Page() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <BrandBars className="absolute inset-x-0 top-0 h-1.5" />
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-[var(--shadow-card)]">
        <div className="mb-6 flex justify-center"><LogoVertical height={110} /></div>
        <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
          <Content />
        </Suspense>
      </div>
    </main>
  );
}
