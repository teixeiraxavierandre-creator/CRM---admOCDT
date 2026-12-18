"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Envia o formulário para a ação do servidor SEM o "reset" automático que o React faz em
 * `<form action={...}>`. Com o reset, depois de um erro de validação as listas de seleção voltavam
 * para a primeira opção (ex.: "Perfil de acesso" mostrando "Administrador") enquanto a tela achava
 * que outra opção estava escolhida. Assim, após um erro, tudo o que a pessoa preencheu continua igual.
 */
export function submitKeepingValues(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => action(formData));
  };
}
