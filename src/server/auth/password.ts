import { hash, verify } from "@node-rs/argon2";

/**
 * Senhas com Argon2id (padrão recomendado pela OWASP).
 * Parâmetros: 19 MiB de memória, 2 iterações, 1 thread — o mínimo recomendado,
 * suficiente para dificultar ataques de força bruta sem deixar o login lento.
 */
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const PASSWORD_MIN_LENGTH = 10;

export function hashPassword(plain: string) {
  return hash(plain, OPTIONS);
}

export async function verifyPassword(hashed: string, plain: string) {
  if (!hashed.startsWith("$argon2")) return false; // hash inválido/desativado
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

/** Hash fixo usado quando o e-mail não existe, para o tempo de resposta não revelar quais e-mails existem. */
let dummyHash: Promise<string> | null = null;
export async function verifyDummy(plain: string) {
  dummyHash ??= hashPassword("senha-ficticia-para-igualar-tempo");
  await verify(await dummyHash, plain).catch(() => false);
  return false;
}

/** Regras de senha: mínimo de 10 caracteres, com pelo menos uma letra e um número. */
export function passwordProblems(plain: string): string | null {
  if (plain.length < PASSWORD_MIN_LENGTH) return `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (plain.length > 128) return "A senha pode ter no máximo 128 caracteres.";
  if (!/[A-Za-zÀ-ÿ]/.test(plain) || !/\d/.test(plain)) return "A senha precisa ter letras e números.";
  return null;
}
