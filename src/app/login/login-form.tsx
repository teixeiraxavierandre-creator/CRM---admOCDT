"use client";

import { useRouter } from "next/navigation";
import { Eye, EyeOff, Info, LogIn } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function LoginForm() {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);

  return (
    <form
      className="mt-8 flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/dashboard");
      }}
    >
      <Field label="E-mail" htmlFor="login-email">
        <Input id="login-email" name="email" type="email" autoComplete="username" placeholder="voce@ocaradotrafego.com.br" />
      </Field>
      <Field label="Senha" htmlFor="login-password">
        <div className="relative">
          <Input id="login-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" className="pr-10" />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-subtle hover:text-foreground"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      <div className="flex items-center justify-between text-sm">
        <label className="flex items-center gap-2 text-muted">
          <input type="checkbox" className="size-4 accent-[var(--brand)]" /> Manter conectado
        </label>
        <button type="button" onClick={() => setForgot((f) => !f)} className="font-semibold text-brand-text hover:underline">
          Esqueci minha senha
        </button>
      </div>
      {forgot && (
        <p className="rounded-lg bg-info-soft p-3 text-[13px] text-info">
          A recuperação por e-mail depende de um serviço de envio. Até lá, peça ao administrador para redefinir sua senha.
        </p>
      )}
      <Button type="submit" size="lg" className="justify-center">
        <LogIn /> Entrar
      </Button>
      <p className="flex gap-2 rounded-lg border border-dashed border-warning/40 bg-warning-soft p-3 text-[13px] text-warning">
        <Info className="mt-0.5 size-4 shrink-0" />
        Etapa 3: o login ainda é visual. Ao entrar, você acessa o modo demonstração. A autenticação real chega na Etapa 5.
      </p>
    </form>
  );
}
