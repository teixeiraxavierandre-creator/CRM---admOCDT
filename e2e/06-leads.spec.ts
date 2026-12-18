/* Cadastro e gestão de leads: criar, validar, editar, anotar, agendar/concluir atividade, buscar, excluir. */
import { dialog, expect, expectNotFound, main, open, settle, test, unique } from "./helpers";

test.describe.configure({ mode: "serial" });
const company = unique("Padaria Pão Dourado");
let leadPath = "";

test("vendedora cria lead (com validação) e a ficha abre com tudo salvo", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, "/leads");
  await ana.locator("header").getByRole("button", { name: "Novo lead" }).click();
  await dialog(ana).waitFor();
  await ana.click('dialog[open] button[type="submit"]');
  await expect(dialog(ana)).toContainText("Informe o nome");
  await ana.fill("#lf-name", "Carla Mendes");
  await ana.fill("#lf-company", company);
  await ana.fill("#lf-wpp", "(11) 98888-7777");
  await ana.fill("#lf-email", "carla@exemplo.teste");
  await ana.fill("#lf-city", "Santos");
  await ana.selectOption("#lf-uf", "SP");
  await ana.selectOption("#lf-source", { index: 1 });
  await ana.selectOption("#lf-service", { index: 1 });
  await ana.fill("#lf-value", "3.200");
  await expect(ana.locator("#lf-owner")).toHaveCount(0); // vendedora não escolhe o responsável
  await ana.click('dialog[open] button[type="submit"]');
  await ana.waitForURL(/\/leads\/[^/?]+$/);
  leadPath = new URL(ana.url()).pathname;
  await ana.getByRole("heading", { name: company }).waitFor();
  const t = await main(ana).innerText();
  expect(t).toMatch(/R\$\s3\.200/);
  expect(t).toContain("Santos/SP");
  expect(t).toContain("Lead criado");
});

test("edição, anotação e atividade ficam gravadas (inclusive após recarregar)", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, leadPath);
  await main(ana).getByRole("button", { name: "Editar" }).click();
  await ana.fill("#lf-value", "4.500,00");
  await ana.fill("#lf-city", "Guarujá");
  await ana.click('dialog[open] button[type="submit"]');
  await settle(ana);
  await expect(main(ana)).toContainText("Guarujá/SP");
  await expect(main(ana)).toContainText(/Dados alterados: .*(Cidade|Valor)/);

  await ana.fill('textarea[name="body"]', "Cliente quer começar em janeiro (teste E2E).");
  await ana.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(main(ana)).toContainText("Cliente quer começar em janeiro");

  await ana.getByRole("button", { name: "Agendar atividade" }).first().click();
  await ana.selectOption("#act-type", "REUNIAO");
  await ana.fill("#act-title", "Reunião de proposta E2E");
  await ana.fill("#act-time", "15:00");
  await ana.click('dialog[open] button[type="submit"]');
  await settle(ana);
  await ana.getByRole("tab", { name: /Atividades/ }).click();
  await expect(main(ana)).toContainText("Reunião de proposta E2E");
  await ana.getByRole("checkbox", { name: "Concluir: Reunião de proposta E2E" }).click();
  await settle(ana);
  await expect(main(ana)).toContainText("Concluída");

  await ana.reload();
  await ana.getByRole("heading", { name: company }).waitFor();
  const t = await main(ana).innerText();
  expect(t).toMatch(/R\$\s4\.500/);
  expect(t).toContain("Cliente quer começar em janeiro");
  expect(t).toContain("Atividade concluída");
});

test("tela Atividades cria tarefa ligada ao lead; lista e funil mostram o lead", async ({ as }) => {
  const ana = await as("ana");
  await open(ana, "/atividades");
  await ana.getByRole("button", { name: "Nova atividade" }).click();
  await ana.selectOption("#act-lead", { label: company });
  await ana.fill("#act-title", "Ligar para confirmar E2E");
  await ana.click('dialog[open] button[type="submit"]');
  await settle(ana);
  await ana.getByRole("tab", { name: /Próximas/ }).click();
  await expect(main(ana)).toContainText("Ligar para confirmar E2E");
  expect(await open(ana, "/leads?q=Padaria")).toContain(company);
  expect(await open(ana, "/funil")).toContain(company);
});

test("outro vendedor não encontra o lead; gestora não exclui; admin exclui", async ({ as }) => {
  const bruno = await as("bruno");
  expect(await open(bruno, "/leads?q=Padaria")).not.toContain(company);
  await bruno.goto(leadPath);
  await expectNotFound(bruno, company, "Carla Mendes");

  const gestor = await as("gestor");
  await open(gestor, leadPath);
  await expect(main(gestor).getByRole("button", { name: "Excluir lead" })).toHaveCount(0);

  const admin = await as("admin");
  await open(admin, leadPath);
  await main(admin).getByRole("button", { name: "Excluir lead" }).click();
  await dialog(admin).waitFor();
  await admin.click('dialog[open] button[type="submit"]');
  await admin.waitForURL(/\/leads$/);
  expect(await open(admin, "/leads?q=Padaria")).not.toContain(company);
  const ana = await as("ana");
  expect(await open(ana, "/leads?q=Padaria")).not.toContain(company);
});

test("gestora cria lead escolhendo o vendedor da equipe", async ({ as }) => {
  const gestor = await as("gestor");
  const name = unique("Lead da gestora");
  await open(gestor, "/leads");
  await gestor.locator("header").getByRole("button", { name: "Novo lead" }).click();
  await gestor.fill("#lf-name", name);
  await gestor.click('dialog[open] button[type="submit"]');
  await expect(dialog(gestor)).toContainText("vendedor");
  await gestor.selectOption("#lf-owner", { label: "Bruno Costa" });
  await gestor.click('dialog[open] button[type="submit"]');
  await gestor.waitForURL(/\/leads\/[^/?]+$/);
  const bruno = await as("bruno");
  expect(await open(bruno, "/leads?q=" + encodeURIComponent("Lead da gestora"))).toContain(name);
});

test("busca e filtros da lista de leads", async ({ as }) => {
  const admin = await as("admin");
  await open(admin, "/leads");
  await main(admin).locator('select[aria-label="Responsável"]').selectOption({ label: "Camila Rocha" });
  await admin.waitForTimeout(300);
  const t = await main(admin).innerText();
  expect(t).toContain("Burger do Vini");
  expect(t).not.toContain("Bistrô Alecrim");
  await main(admin).getByRole("tab", { name: /Ganhos/ }).click();
  await admin.waitForTimeout(300);
  const won = await main(admin).innerText();
  expect(won).toContain("Moda Carol");
  expect(won).not.toContain("Burger do Vini");
});
