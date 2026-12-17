import { createHash, randomBytes } from "node:crypto";

/** Token de sessão: 256 bits aleatórios. Só o navegador conhece o token; o banco guarda o hash. */
export function generateSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
