"use client";

import { useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { loginAction, type FormState } from "@/server/auth/actions";

export function LoginForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="mt-8 flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && (
        <p role="alert" className="flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      )}
      <Field label="E-mail" htmlFor="login-email" error={fe.email}>
        <Input
          id="login-email" name="email" type="email" autoComplete="username" required autoFocus
          defaultValue={state.values?.email} key={state.values?.email}
          placeholder="voce@ocaradotrafego.com.br" aria-invalid={!!fe.email || undefined}
        />
      </Field>
      <Field label="Senha" htmlFor="login-password" error={fe.password}>
        <div className="relative">
          <Input id="login-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required className="pr-10" aria-invalid={!!fe.password || undefined} />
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
          <input type="checkbox" name="remember" className="size-4 accent-[var(--brand)]" /> Manter conectado
        </label>
        <button type="button" onClick={() => setForgot((f) => !f)} className="font-semibold text-brand-text hover:underline" aria-expanded={forgot}>
          Esqueci minha senha
        </button>
      </div>
      {forgot && (
        <p className="rounded-lg bg-info-soft p-3 text-[13px] text-info">
          O CRM ainda não tem serviço de envio de e-mail. Peça ao administrador para redefinir sua senha: ele cria uma senha provisória e você escolhe a nova no próximo acesso.
        </p>
      )}
      <Button type="submit" size="lg" className="justify-center" disabled={pending}>
        <LogIn /> {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
