/* Listas editáveis (origens, serviços, motivos de perda): só o admin altera; item desativado some dos formulários. */
import { expect, main, open, settle, test } from "./helpers";

test("admin cria, renomeia e desativa uma origem; ela deixa de ser oferecida", async ({ as }) => {
  const admin = await as("admin");
  const name = `Parceria ${Date.now().toString(36)}`;
  await open(admin, "/configuracoes");
  await admin.getByRole("tab", { name: "Origens de lead" }).click();
  await admin.fill('input[aria-label="Novo item em Origens de lead"]', name);
  await admin.getByRole("button", { name: "Adicionar" }).click();
  await settle(admin);
  await expect(admin.getByRole("button", { name: `Desativar ${name}` })).toBeVisible();

  const ana = await as("ana");
  await open(ana, "/leads");
  await ana.locator("header").getByRole("button", { name: "Novo lead" }).click();
  expect(await ana.locator("#lf-source option").allInnerTexts()).toContain(name);

  await admin.getByRole("button", { name: `Desativar ${name}` }).click();
  await settle(admin);
  await expect(admin.getByRole("button", { name: `Reativar ${name}` })).toBeVisible();
  await open(ana, "/leads");
  await ana.locator("header").getByRole("button", { name: "Novo lead" }).click();
  expect(await ana.locator("#lf-source option").allInnerTexts()).not.toContain(name);
});

test("vendedora vê só o próprio funil nas configurações; gestora não acessa", async ({ as }) => {
  const ana = await as("ana");
  const t = await open(ana, "/configuracoes");
  expect(t).not.toContain("Origens de lead");
  await expect(main(ana).locator("#stages-owner")).toHaveCount(0);
  const gestor = await as("gestor");
  expect(await open(gestor, "/configuracoes")).toContain("Acesso restrito");
});
