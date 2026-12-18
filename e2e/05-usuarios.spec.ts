/* Ciclo de vida de um usuário: criação, senha provisória, primeiro acesso, edição, desativação. */
import { dialog, expect, login, main, open, settle, test } from "./helpers";

test.describe.configure({ mode: "serial" });

test("admin cria vendedor; ele troca a senha no 1º acesso, vê funil vazio e perde o acesso ao ser desativado", async ({ as, browser }) => {
  const admin = await as("admin");
  const email = `novo.vendedor.${Date.now()}@teste.ocdt`;
  await open(admin, "/usuarios");
  await admin.getByRole("button", { name: "Novo usuário" }).click();
  await admin.getByRole("button", { name: "Criar usuário" }).click();
  await expect(dialog(admin).getByText(/Informe o nome/)).toBeVisible();
  await admin.fill("#uf-name", "Vendedor Novo E2E");
  await admin.fill("#uf-email", email);
  await admin.fill("#uf-title", "Executivo de vendas");
  await admin.selectOption("#uf-role", "VENDEDOR");
  await admin.selectOption("#uf-manager", { label: "Juliana Prado" });
  await admin.fill("#uf-pass", "curta");
  await admin.getByRole("button", { name: "Criar usuário" }).click();
  await expect(dialog(admin).getByText(/10 caracteres/)).toBeVisible();
  // Depois do erro, perfil e gestor continuam os escolhidos (antes voltavam para "Administrador").
  await expect(admin.locator("#uf-role")).toHaveValue("VENDEDOR");
  await expect(admin.locator("#uf-manager option:checked")).toHaveText("Juliana Prado");
  await expect(admin.locator("#uf-name")).toHaveValue("Vendedor Novo E2E");
  await admin.fill("#uf-pass", "Provisoria2026");
  await admin.getByRole("button", { name: "Criar usuário" }).click();
  await admin.getByText("Usuário criado").first().waitFor();
  expect(await main(admin).innerText()).toContain(email);

  // Primeiro acesso: obrigado a trocar a senha.
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, email, "Provisoria2026");
  await page.waitForURL("**/alterar-senha");
  await page.goto("/dashboard");
  await page.waitForURL("**/alterar-senha");
  await page.fill("#pw-current", "Provisoria2026");
  await page.fill("#pw-next", "MinhaSenhaNova2026");
  await page.fill("#pw-confirm", "MinhaSenhaNova2026");
  await page.getByRole("button", { name: /Definir nova senha/ }).click();
  await page.waitForURL("**/dashboard");
  const funil = await open(page, "/funil");
  expect(funil).toContain("Novo lead");
  expect(funil).not.toContain("Bistrô Alecrim");

  // Gestora vê o novo vendedor na equipe.
  const gestor = await as("gestor");
  expect(await open(gestor, "/equipe")).toContain("Vendedor Novo E2E");

  // Edição e desativação.
  await open(admin, "/usuarios");
  await admin.getByRole("button", { name: "Editar Vendedor Novo E2E" }).click();
  await admin.fill("#uf-title", "Closer");
  await admin.getByRole("button", { name: "Salvar alterações" }).click();
  await settle(admin);
  expect(await main(admin).innerText()).toContain("Closer");
  await admin.getByRole("button", { name: "Desativar Vendedor Novo E2E" }).click();
  await dialog(admin).getByRole("button", { name: "Desativar conta" }).click();
  await settle(admin);

  // A sessão aberta do vendedor cai na hora; e o login passa a ser recusado.
  await page.goto("/dashboard");
  await page.waitForURL(/\/login/);
  await login(page, email, "MinhaSenhaNova2026");
  await expect(page.getByText(/conta está desativada/)).toBeVisible();
  await ctx.close();

  const audit = await open(admin, "/auditoria?categoria=user");
  for (const k of ["Usuário criado", "Usuário editado", "Usuário desativado"]) expect(audit).toContain(k);
});

test("admin não consegue desativar a própria conta nem mudar o próprio perfil", async ({ as }) => {
  const admin = await as("admin");
  await open(admin, "/usuarios");
  await expect(admin.getByRole("button", { name: "Desativar Marcos Lima" })).toHaveCount(0);
  await admin.getByRole("button", { name: "Editar Marcos Lima" }).click();
  await admin.selectOption("#uf-role", "GESTOR");
  await admin.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(dialog(admin).getByText(/próprio perfil/)).toBeVisible();
});
