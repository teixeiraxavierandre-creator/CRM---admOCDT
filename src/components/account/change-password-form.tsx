"use client";

import { CheckCircle2 } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { changePasswordAction, type FormState } from "@/server/auth/actions";

/** Troca de senha. `forced`: primeiro acesso ou senha redefinida pelo administrador. */
export function ChangePasswordForm({ forced = false }: { forced?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" key={state.ok ? "ok" : "form"}>
      {forced && <input type="hidden" name="redirectTo" value="dashboard" />}
      {state.ok && (
        <p role="status" className="flex gap-2 rounded-lg bg-success-soft p-3 text-[13px] font-medium text-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {state.message}
        </p>
      )}
      <Field label={forced ? "Senha provisória (atual)" : "Senha atual"} htmlFor="pw-current" error={fe.current}>
        <Input id="pw-current" name="current" type="password" autoComplete="current-password" required aria-invalid={!!fe.current || undefined} />
      </Field>
      <Field label="Nova senha" htmlFor="pw-next" error={fe.next} hint="Mínimo de 10 caracteres, com letras e números.">
        <Input id="pw-next" name="next" type="password" autoComplete="new-password" required aria-invalid={!!fe.next || undefined} />
      </Field>
      <Field label="Repita a nova senha" htmlFor="pw-confirm" error={fe.confirm}>
        <Input id="pw-confirm" name="confirm" type="password" autoComplete="new-password" required aria-invalid={!!fe.confirm || undefined} />
      </Field>
      <Button type="submit" disabled={pending} className="justify-center">{pending ? "Salvando…" : forced ? "Definir nova senha e entrar" : "Alterar senha"}</Button>
    </form>
  );
}
