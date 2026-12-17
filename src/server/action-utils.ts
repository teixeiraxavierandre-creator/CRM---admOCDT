import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "./auth/actions";
import { dbGuardMessage } from "./db/guard-error";
import { DomainError, ForbiddenError, NotFoundError } from "./errors";

/**
 * Executa uma ação de formulário e traduz os erros conhecidos em mensagens para a tela.
 * Erros inesperados continuam subindo (e aparecem no log do servidor).
 */
export async function runAction<T>(
  fn: () => Promise<T>,
  opts: { values?: Record<string, string>; message: string; revalidate?: string; data?: (r: T) => Record<string, string> },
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
    if (e instanceof ForbiddenError) return { values, error: e.message };
    const guard = dbGuardMessage(e);
    if (guard) return { values, error: `O banco recusou a operação: ${guard}.` };
    throw e;
  }
  revalidatePath(opts.revalidate ?? "/", "layout");
  return { ok: true, message: opts.message, data: opts.data?.(result) };
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
