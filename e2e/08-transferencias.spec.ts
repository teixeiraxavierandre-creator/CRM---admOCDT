/* Transferência de leads: individual (com histórico e tarefas) e em lote; quem perde o lead perde o acesso. */
import { dialog, expect, expectNotFound, main, open, settle, test, unique } from "./helpers";

test.describe.configure({ mode: "serial" });

test("gestora transfere um lead da Ana para o Bruno: tudo vai junto e a Ana perde o acesso", async ({ as }) => {
  const gestor = await as("gestor");
  const name = unique("Lead transferência");
  await open(gestor, "/leads");
  await gestor.locator("header").getByRole("button", { name: "Novo lead" }).click();
  await gestor.fill("#lf-name", name);
  await gestor.selectOption("#lf-owner", { label: "Ana Souza" });
  await gestor.click('dialog[open] button[type="submit"]');
  await gestor.waitForURL(/\/leads\/[^/?]+$/);
  const leadPath = new URL(gestor.url()).pathname;

  const ana = await as("ana");
  await open(ana, leadPath);
  await ana.fill('textarea[name="body"]', "Anotação da Ana antes da transferência");
  await ana.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(main(ana)).toContainText("Anotação da Ana");
  await expect(main(ana).getByRole("button", { name: "Transferir" })).toHaveCount(0); // vendedora não transfere

  await open(gestor, leadPath);
  await main(gestor).getByRole("button", { name: "Transferir" }).click();
  await expect(dialog(gestor).getByRole("button", { name: "Transferir lead" })).toBeDisabled();
  await gestor.selectOption("#tr-to", { label: "Bruno Costa" });
  expect(await gestor.locator("#tr-stage option:checked").innerText()).toBe("Novo lead");
  await gestor.fill("#tr-reason", "Redistribuição (teste E2E)");
  await dialog(gestor).getByRole("button", { name: "Transferir lead" }).click();
  await settle(gestor);
  await expect(main(gestor)).toContainText("Transferido de Ana Souza para Bruno Costa");

  // Página da Ana ainda aberta: a próxima ação é recusada e a tela deixa de mostrar o lead.
  await ana.fill('textarea[name="body"]', "Tentando anotar depois");
  await ana.getByRole("button", { name: "Salvar anotação" }).click();
  await settle(ana);
  await expect(main(ana)).toContainText(/não encontrado/i);
  await ana.goto(leadPath);
  await expectNotFound(ana, name, "Anotação da Ana");

  const bruno = await as("bruno");
  const t = await open(bruno, leadPath);
  expect(t).toContain("Anotação da Ana antes da transferência");
  expect(t).toContain("Transferido de Ana Souza");
});

test("transferência em lote (Camila → Ana) e histórico de transferências", async ({ as }) => {
  const gestor = await as("gestor");
  await open(gestor, "/leads");
  await main(gestor).locator('select[aria-label="Responsável"]').selectOption({ label: "Camila Rocha" });
  await gestor.waitForTimeout(300);
  await gestor.getByRole("checkbox", { name: "Selecionar Burger do Vini" }).check();
  await gestor.getByRole("checkbox", { name: "Selecionar Pires Lançamentos" }).check();
  await main(gestor).getByRole("button", { name: "Transferir" }).click();
  await gestor.selectOption("#btr-to", { label: "Ana Souza" });
  await gestor.fill("#btr-reason", "Férias da Camila (teste E2E)");
  await dialog(gestor).getByRole("button", { name: "Transferir" }).click();
  await expect(gestor.getByText("2 leads transferidos")).toBeVisible();

  const ana = await as("ana");
  const funil = await open(ana, "/funil");
  expect(funil).toContain("Burger do Vini");
  expect(funil).toContain("Pires Lançamentos");
  const camila = await as("camila");
  const list = await open(camila, "/leads");
  expect(list).not.toContain("Burger do Vini");

  const hist = await open(gestor, "/transferencias");
  expect(hist).toContain("Burger do Vini");
  expect(hist).toContain("Juliana");
  expect(await open(ana, "/leads")).toBeTruthy();
  await expect(ana.getByRole("checkbox", { name: /^Selecionar/ })).toHaveCount(0);
});
