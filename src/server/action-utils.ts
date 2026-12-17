import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "./auth/actions";
import { dbGuardMessage } from "./db/guard-error";
import { getCurrentSession } from "./auth/current";
import { db } from "./db";
import { DomainError, ForbiddenError, NotFoundError } from "./errors";
import { getRequestInfo } from "./request";
import { recordDenied, reportUnexpected } from "./security";

/**
 * Executa uma ação de formulário e traduz os erros conhecidos em mensagens para a tela.
 * Ação proibida fica registrada na auditoria. Erros inesperados: o detalhe vai só para o log do
 * servidor; a tela recebe uma mensagem genérica com um código para localizar o erro.
 */
export async function runAction<T>(
  fn: () => Promise<T>,
  opts: { values?: Record<string, string>; message: string; audit?: string; revalidate?: string; data?: (r: T) => Record<string, string> },
): Promise<FormState> {
  const values = opts.values ?? {};
  let result: T;
  try {
    result = await fn();
  } catch (e) {
    if (e instanceof DomainError) return { values, ...(e.field ? { fieldErrors: { [e.field]: e.message } } : { error: e.message }) };
    if (e instanceof z.ZodError) return { values, fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) };
    if (e instanceof NotFoundError) {
      // O registro saiu do alcance (ex.: lead transferido): atualiza a tela para não manter dados antigos à vista.
      revalidatePath(opts.revalidate ?? "/", "layout");
      return { values, error: e.message };
    }
    if (e instanceof ForbiddenError) {
      const user = await getCurrentSession().catch(() => null);
      await recordDenied(db, user, { area: `ação “${(opts.audit ?? opts.message).replace(/\.$/, "")}”`, detail: e.message }, await getRequestInfo().catch(() => ({})));
      return { values, error: e.message };
    }
    const guard = dbGuardMessage(e);
    if (guard) return { values, error: `O banco recusou a operação: ${guard}.` };
    if (isFrameworkSignal(e)) throw e;
    const code = reportUnexpected(e, opts.audit ?? opts.message);
    return { values, error: `Não foi possível concluir agora. Tente de novo; se continuar, informe o código ${code} ao administrador.` };
  }
  revalidatePath(opts.revalidate ?? "/", "layout");
  return { ok: true, message: opts.message, data: opts.data?.(result) };
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

/** redirect(), notFound() etc. do Next funcionam lançando "erros" especiais: precisam continuar subindo. */
function isFrameworkSignal(e: unknown) {
  const digest = (e as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && /^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/.test(digest);
}
