/* Dashboard por perfil com os números do seed de teste (18 leads, 3 ganhos, 3 perdidos). Roda antes dos testes que alteram dados. */
import { expect, main, open, test } from "./helpers";
import type { Page } from "@playwright/test";

const kpi = async (page: Page, label: string) => {
  const card = main(page).locator(`span:text-is("${label}")`).first().locator("xpath=../..");
  return (await card.innerText()).split("\n").map((x) => x.trim()).filter(Boolean)[1];
};

test("CEO: indicadores da empresa, comparativo e filtros", async ({ as }) => {
  const page = await as("admin");
  const text = await open(page, "/dashboard?periodo=tudo");
  for (const l of ["Total de leads", "Oportunidades no período", "Negociações em andamento", "Vendas concluídas", "Vendas perdidas", "Taxa de conversão", "Valor total das oportunidades", "Valor vendido", "Comparativo da equipe", "Desempenho individual", "Resultados por origem", "Motivos de perda"])
    expect(text).toContain(l);
  expect(await kpi(page, "Total de leads")).toBe("18");
  expect(await kpi(page, "Vendas concluídas")).toBe("3");
  expect(await kpi(page, "Vendas perdidas")).toBe("3");
  expect(await kpi(page, "Taxa de conversão")).toBe("50%");

  await main(page).getByRole("table", { name: "Desempenho individual" }).getByRole("button", { name: /Bruno Costa/ }).click();
  await page.getByRole("heading", { name: "Desempenho de Bruno Costa" }).waitFor();
  expect(await kpi(page, "Total de leads")).toBe("6");
  await page.selectOption("#dash-vendedor", "");
  await page.getByRole("heading", { name: "Visão geral da empresa" }).waitFor();
  await page.selectOption("#dash-periodo", "ano");
  await page.waitForURL("**periodo=ano**");
});

test("gestor: equipe, leads sem contato e acompanhamento", async ({ as }) => {
  const page = await as("gestor");
  const text = await open(page, "/dashboard?periodo=tudo");
  for (const l of ["Leads da equipe", "Desempenho dos vendedores", "Leads sem contato", "Oportunidades que precisam de acompanhamento"]) expect(text).toContain(l);
  expect(await kpi(page, "Leads da equipe")).toBe("18");
  expect(await kpi(page, "Leads sem contato")).toBe("2");
});

test("vendedor: só os próprios números, sem filtro de vendedor (nem pela URL)", async ({ as }) => {
  const page = await as("ana");
  let text = await open(page, "/dashboard?periodo=tudo");
  for (const l of ["Meus leads", "Leads por etapa", "Minha taxa de conversão", "Próximas atividades", "Precisam de atenção"]) expect(text).toContain(l);
  expect(text).not.toContain("Comparativo da equipe");
  expect(await kpi(page, "Meus leads")).toBe("6");
  await expect(page.locator("#dash-vendedor")).toHaveCount(0);
  // Tentando ver o Bruno pela URL (id do seed): continua só com os dados dela.
  text = await open(page, "/dashboard?periodo=tudo&vendedor=qualquer-id");
  expect(await kpi(page, "Meus leads")).toBe("6");
  const html = await page.content();
  for (const other of ["Game Point", "Cantina da Nona", "Burger do Vini"]) expect(html).not.toContain(other);
});
