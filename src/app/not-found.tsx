import Link from "next/link";
import { BrandBars, LogoVertical } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <BrandBars className="absolute inset-x-0 top-0 h-1.5" />
      <LogoVertical height={110} />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">Página não encontrada</h1>
      <p className="max-w-sm text-sm text-muted">O endereço não existe ou não está disponível para o seu perfil.</p>
      <Link href="/dashboard" className="text-sm font-semibold text-brand-text hover:underline">Ir para o painel</Link>
    </main>
  );
}
