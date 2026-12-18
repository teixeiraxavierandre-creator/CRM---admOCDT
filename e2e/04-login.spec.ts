/* Login, saída e proteção contra tentativas repetidas. */
import { expect, login, test, USERS } from "./helpers";

test("senha errada: mensagem genérica (não revela se o e-mail existe)", async ({ page }) => {
  await login(page, USERS.camila, "SenhaErrada123");
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await login(page, "nao.existe@teste.ocdt", "SenhaErrada123");
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});

test("login leva ao destino pedido e a saída encerra a sessão no servidor", async ({ page }) => {
  await page.goto("/funil");
  await page.waitForURL(/\/login\?next=%2Ffunil/);
  await page.fill("#login-email", USERS.camila);
  await page.fill("#login-password", "TesteOCDT2026");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/funil");
  const cookie = (await page.context().cookies()).find((c) => c.name === "ocdt_session")!;
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL("**/login");
  // O mesmo cookie, reaproveitado depois da saída, não vale mais.
  await page.context().addCookies([cookie]);
  await page.goto("/dashboard");
  await page.waitForURL(/\/login/);
});

test("bloqueio após 5 erros seguidos na mesma conta", async ({ page }) => {
  const email = `bloqueio.${Date.now()}@teste.ocdt`;
  for (let i = 0; i < 5; i++) {
    await login(page, email, `Errada${i}123456`);
    await page.getByText(/incorretos|Muitas tentativas/).first().waitFor();
  }
  await login(page, email, "Errada9123456");
  await expect(page.getByText(/Muitas tentativas/)).toBeVisible();
});

test("endereço de retorno externo é ignorado (sem redirecionamento aberto)", async ({ page }) => {
  await page.goto("/login?next=https://site-malicioso.example/x");
  await page.fill("#login-email", USERS.camila);
  await page.fill("#login-password", "TesteOCDT2026");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard");
  expect(new URL(page.url()).host).toBe("localhost:3100");
});
