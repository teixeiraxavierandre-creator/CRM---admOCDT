import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Garante a regra de arquitetura: só a camada src/server/data lê leads, atividades,
 * notas, linha do tempo e transferências (sempre com o escopo do usuário).
 * Se alguém escrever uma consulta direta numa tela ou ação, este teste falha.
 */
const ROOT = join(process.cwd(), "src");
const ALLOWED = [join("src", "server", "data"), join("src", "generated")];
const READ = /\b(?:db|tx|prisma)\.(lead|activity|note|timelineEvent|leadTransfer)\.(findMany|findFirst|findFirstOrThrow|findUnique|findUniqueOrThrow|count|aggregate|groupBy)\b/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

describe("porta única de acesso aos dados", () => {
  it("nenhum arquivo fora de src/server/data consulta leads/atividades/notas diretamente", () => {
    const offenders = files(ROOT)
      .filter((f) => !ALLOWED.some((a) => f.includes(a)))
      .filter((f) => READ.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
