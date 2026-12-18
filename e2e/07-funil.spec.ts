/* Funis em Kanban: arrastar (mouse e teclado), ganho/perda com motivo, reabrir, personalizar etapas. */
import type { Page } from "@playwright/test";
import { dialog, expect, leadHref, main, open, settle, test } from "./helpers";

test.describe.configure({ mode: "serial" });
const col = (p: Page, name: string) => main(p).locator(`section[aria-label="${name}"]`);
const card = (p: Page, company: string) => main(p).getByRole("link", { name: new RegExp(company) });

async function drag(p: Page, company: string, colName: string) {
  const vp = p.viewportSize()!;
  await p.setViewportSize({ width: 3200, height: vp.height }); // todas as colunas visíveis
  await p.waitForTimeout(200);
  await col(p, colName).scrollIntoViewIfNeeded();
  await card(p, company).scrollIntoViewIfNeeded();
  const a = (await card(p, company).boundingBox())!;
  const b = (await col(p, colName).boundingBox())!;
  await p.mouse.move(a.x + a.width / 3, a.y + 20);
  await p.mouse.down();
  await p.mouse.move(a.x + a.width / 3 + 10, a.y + 30, { steps: 4 });
  await p.mouse.move(b.x + b.width / 2, b.y + 80, { steps: 12 });
  await p.mouse.up();
  await p.setViewportSize(vp);
  await settle(p);
}

test("arrastar com o mouse move o lead e persiste", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, "/funil");
  await drag(ana, "Bistrô Alecrim", "Contato realizado");
  await expect(col(ana, "Contato realizado")).toContainText("Bistrô Alecrim");
  expect(ana.url()).toMatch(/\/funil$/); // arrastar não abre a ficha
  await open(ana, "/funil");
  await expect(col(ana, "Contato realizado")).toContainText("Bistrô Alecrim");
});

test("perder exige motivo; cancelar não move", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, "/funil");
  await drag(ana, "Studio Reis Moda", "Perdido");
  await dialog(ana).getByRole("button", { name: "Cancelar" }).click();
  await settle(ana);
  await expect(col(ana, "Reunião agendada")).toContainText("Studio Reis Moda");

  await drag(ana, "Fest Kids Locações", "Perdido");
  await dialog(ana).getByRole("button", { name: "Marcar como perdido" }).click();
  await expect(dialog(ana)).toContainText("Escolha o motivo");
  await ana.selectOption("#loss-reason", { label: "Preço" });
  await ana.fill("#loss-note", "Achou caro (teste E2E)");
  await dialog(ana).getByRole("button", { name: "Marcar como perdido" }).click();
  await settle(ana);
  await expect(col(ana, "Perdido")).toContainText("Fest Kids Locações");
  await expect(col(ana, "Perdido")).toContainText("Preço");
});

test("teclado: alça 'Mover' + espaço + seta + Enter move o cartão", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, "/funil");
  await ana.getByRole("button", { name: "Mover Studio Reis Moda" }).focus();
  await ana.keyboard.press("Space");
  await ana.waitForTimeout(250);
  await ana.keyboard.press("ArrowRight");
  await ana.waitForTimeout(250);
  await ana.keyboard.press("Enter");
  await settle(ana);
  await expect(col(ana, "Proposta enviada")).toContainText("Studio Reis Moda");
});

test("ficha: botões de etapa, Ganho e Reabrir", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, await leadHref(ana, "Paiva Imóveis")); // Em negociação
  await ana.getByRole("button", { name: "Proposta enviada" }).click();
  await expect(main(ana)).toContainText("Etapa: Em negociação → Proposta enviada");
  await main(ana).getByRole("button", { name: "Ganho" }).click();
  await expect(main(ana)).toContainText("Reabrir negociação");
  await ana.getByRole("button", { name: "Reabrir negociação" }).click();
  await ana.selectOption("#reopen-stage", { label: "Em negociação" });
  await dialog(ana).getByRole("button", { name: "Reabrir" }).click();
  await expect(main(ana)).toContainText("Lead reaberto em Em negociação");
});

test("vendedora personaliza o funil; nomes repetidos e remoção de etapa com leads são barrados", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, "/configuracoes");
  await expect(ana.getByRole("button", { name: "Remover Contato realizado" })).toBeDisabled();
  await ana.getByRole("button", { name: "Adicionar etapa" }).click();
  await main(ana).locator('input[aria-label^="Nome da etapa"]').last().fill("Follow-up");
  await ana.getByRole("button", { name: "Subir Follow-up" }).click();
  await ana.getByRole("button", { name: "Salvar funil" }).click();
  await settle(ana);
  await open(ana, "/funil");
  const names = await main(ana).locator("section h2").allInnerTexts();
  expect(names.join("|")).toBe("Novo lead|Tentativa de contato|Contato realizado|Reunião agendada|Proposta enviada|Follow-up|Em negociação|Venda concluída|Perdido");

  await open(ana, "/configuracoes");
  await ana.getByRole("textbox", { name: "Nome da etapa 1" }).fill("Perdido");
  await ana.getByRole("button", { name: "Salvar funil" }).click();
  await expect(main(ana).locator("[role=alert]")).toContainText("duas etapas");
});

test("gestora move lead da equipe; admin edita o funil de outro vendedor", async ({ as }) => {
  const gestor = await as("gestor");
  await open(gestor, "/funil");
  await drag(gestor, "Cantina da Nona", "Tentativa de contato");
  await expect(col(gestor, "Tentativa de contato")).toContainText("Cantina da Nona");

  const admin = await as("admin");
  await open(admin, "/configuracoes");
  await admin.selectOption("#stages-owner", { label: "Camila Rocha" });
  await admin.getByRole("textbox", { name: "Nome da etapa 2" }).fill("Primeiro contato");
  await admin.getByRole("button", { name: "Salvar funil" }).click();
  await settle(admin);
  const camila = await as("camila");
  await open(camila, "/funil");
  expect(await main(camila).locator("section h2").allInnerTexts()).toContain("Primeiro contato");

  const audit = await open(admin, "/auditoria");
  for (const k of ["Etapa alterada", "Venda concluída", "Lead perdido", "Lead reaberto", "Funil alterado"]) expect(audit).toContain(k);
});
