import { test as setup, expect } from "@playwright/test";
import { login, stateFile, USERS, type Who } from "./helpers";

// Faz login uma vez por perfil e guarda a sessão para os demais testes.
for (const who of Object.keys(USERS) as Who[]) {
  setup(`login: ${who}`, async ({ page }) => {
    await login(page, USERS[who]);
    await page.waitForURL("**/dashboard");
    await expect(page.locator("h1").first()).toBeVisible();
    await page.context().storageState({ path: stateFile(who) });
  });
}
