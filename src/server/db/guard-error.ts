/**
 * Quando uma trava do banco (trigger "OCDT: ...") recusa uma gravação, o Prisma embrulha o erro.
 * Esta função devolve a mensagem original da trava, ou null se o erro for outro.
 */
export function dbGuardMessage(e: unknown): string | null {
  const meta = (e as { meta?: { driverAdapterError?: { cause?: { originalCode?: string; originalMessage?: string } } } })?.meta;
  const cause = meta?.driverAdapterError?.cause;
  if (cause?.originalCode === "SQLITE_CONSTRAINT_TRIGGER" && cause.originalMessage?.startsWith("OCDT: ")) {
    return cause.originalMessage.slice(6);
  }
  return null;
}
