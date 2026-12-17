/**
 * Conversão de etapa na transferência (usada pela tela e pelo servidor, com a mesma regra):
 * etapa de mesmo nome e mesmo tipo no funil do novo vendedor; senão, a primeira etapa do mesmo tipo
 * (lead em andamento → primeira etapa em andamento; ganho/perdido → etapa final correspondente).
 */
export type StageLike = { id: string; name: string; type: "OPEN" | "WON" | "LOST"; order: number };

export function suggestStage<S extends StageLike>(from: Pick<StageLike, "name" | "type">, target: S[]): S | undefined {
  const same = target.filter((s) => s.type === from.type).sort((a, b) => a.order - b.order);
  const key = from.name.trim().toLocaleLowerCase("pt-BR");
  return same.find((s) => s.name.trim().toLocaleLowerCase("pt-BR") === key) ?? same[0];
}
