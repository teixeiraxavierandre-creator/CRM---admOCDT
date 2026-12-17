/**
 * Proteção contra tentativas repetidas de login (força bruta).
 * - 5 erros seguidos para o mesmo e-mail + IP → bloqueio de 15 minutos.
 * - 30 erros do mesmo IP (qualquer e-mail) → bloqueio de 15 minutos.
 * Fica em memória: zera se o servidor reiniciar. Na hospedagem (Etapa 13) pode ir para o banco/Redis.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 30;

type Entry = { count: number; first: number; lockedUntil?: number };
const store = new Map<string, Entry>();

function get(key: string, now: number) {
  const e = store.get(key);
  if (!e) return undefined;
  if (now - e.first > WINDOW_MS && (!e.lockedUntil || e.lockedUntil < now)) {
    store.delete(key);
    return undefined;
  }
  return e;
}

/** Retorna os minutos restantes de bloqueio, ou 0 se pode tentar. */
export function loginBlockedFor(email: string, ip: string, now = Date.now()) {
  const keys = [`acc:${email}|${ip}`, `ip:${ip}`];
  const until = Math.max(...keys.map((k) => get(k, now)?.lockedUntil ?? 0));
  return until > now ? Math.ceil((until - now) / 60000) : 0;
}

export function registerLoginFailure(email: string, ip: string, now = Date.now()) {
  for (const [key, max] of [[`acc:${email}|${ip}`, MAX_PER_ACCOUNT], [`ip:${ip}`, MAX_PER_IP]] as const) {
    const e = get(key, now) ?? { count: 0, first: now };
    e.count += 1;
    if (e.count >= max) e.lockedUntil = now + WINDOW_MS;
    store.set(key, e);
  }
}

export function registerLoginSuccess(email: string, ip: string) {
  store.delete(`acc:${email}|${ip}`);
}

/** Somente para testes. */
export function resetRateLimit() {
  store.clear();
}
